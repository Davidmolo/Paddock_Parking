import { Body, Controller, Get, Headers, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { Public } from './decorators/public.decorator.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import {
  UpdatePasswordDto,
  UpdateProfileDto,
} from './dto/update-profile.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@Headers('authorization') authorization: string | undefined) {
    return this.authService.meFromToken(authorization);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  updateProfile(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(authorization, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('password')
  updatePassword(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: UpdatePasswordDto,
  ) {
    return this.authService.updatePassword(authorization, dto);
  }
}
