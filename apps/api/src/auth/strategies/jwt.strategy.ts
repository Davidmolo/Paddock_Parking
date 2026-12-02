import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DataStoreService } from '../../data/data-store.service.js';
import type { AuthUser } from '../auth.service.js';

export type JwtPayload = {
  sub: string;
  role: string;
};

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[pms] JWT_SECRET is missing in production — set it in apps/api/.env on the server.',
    );
    return 'paddock-production-set-jwt-secret-in-env';
  }
  return 'paddock-dev-jwt-secret-change-me';
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly store: DataStoreService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret(),
    });
  }

  validate(payload: JwtPayload): AuthUser {
    const user = this.store.user;
    if (payload.sub !== user.id) {
      throw new UnauthorizedException('Invalid token');
    }
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: payload.role || user.role,
    };
  }
}