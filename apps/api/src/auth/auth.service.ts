import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataStoreService } from '../data/data-store.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type {
  UpdatePasswordDto,
  UpdateProfileDto,
} from './dto/update-profile.dto.js';

export type AuthUser = {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly store: DataStoreService,
    private readonly jwt: JwtService,
  ) {}

  login(dto: LoginDto): { token: string; user: AuthUser } {
    const user = this.store.user;
    if (dto.username !== user.username || dto.password !== user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return {
      token: this.jwt.sign({ sub: user.id, role: user.role }),
      user: this.toPublic(user),
    };
  }

  meFromToken(_authHeader: string | undefined): AuthUser {
    return this.toPublic(this.store.user);
  }

  updateProfile(
    _authHeader: string | undefined,
    dto: UpdateProfileDto,
  ): AuthUser {
    this.store.user.name = dto.name.trim();
    this.store.user.email = dto.email.trim();
    if (dto.phone !== undefined) this.store.user.phone = dto.phone.trim();
    return this.toPublic(this.store.user);
  }

  updatePassword(_authHeader: string | undefined, dto: UpdatePasswordDto) {
    if (dto.currentPassword !== this.store.user.password) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }
    this.store.user.password = dto.newPassword;
    return { ok: true };
  }

  private toPublic(user: (typeof this.store.user)): AuthUser {
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    };
  }

}
