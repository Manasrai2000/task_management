import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { ApiCompanyHeader } from '../common/decorators/api-company-header.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import { AuthService } from './auth.service';
import {
  AuthResponseDto,
  MessageResponseDto,
  SwitchCompanyResponseDto,
  UserProfileDto,
} from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SwitchCompanyDto } from './dto/switch-company.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login with email & password',
    description:
      'Authenticates a user and returns JWT access + rotating refresh tokens alongside full user profile details, active company context, resolved role capabilities, and all company memberships.',
  })
  @ApiResponse({ status: 200, type: AuthResponseDto, description: 'Authenticated successfully' })
  @ApiResponse({ status: 401, type: ErrorResponseDto, description: 'Invalid credentials or deactivated account' })
  async login(@Body() dto: LoginDto, @Req() req: Request): Promise<AuthResponseDto> {
    return this.authService.login(dto, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Rotate refresh token and get fresh tokens + profile',
    description:
      'Validates the refresh token, rotates it inside the token family (detecting token reuse), and returns a new token pair with updated user profile details.',
  })
  @ApiResponse({ status: 200, type: AuthResponseDto, description: 'Tokens refreshed successfully' })
  @ApiResponse({ status: 401, type: ErrorResponseDto, description: 'Invalid, expired, or reused refresh token' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request): Promise<AuthResponseDto> {
    return this.authService.refresh(dto.refreshToken, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Logout current session (revoke refresh token)' })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  async logout(
    @Body() dto: RefreshTokenDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MessageResponseDto> {
    await this.authService.logout(dto.refreshToken, user.id);
    return { message: 'Logged out successfully' };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Revoke all active refresh tokens across all devices' })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  async logoutAll(@CurrentUser() user: AuthenticatedUser): Promise<MessageResponseDto> {
    await this.authService.logoutAll(user.id);
    return { message: 'Logged out from all devices successfully' };
  }

  @Get('me')
  @ApiBearerAuth('JWT-auth')
  @ApiCompanyHeader(false)
  @ApiOperation({
    summary: 'Get authenticated user profile & resolved company permissions',
    description:
      'Returns the logged-in user profile, memberships across companies, and active company capabilities scoped to x-company-id (or token company context).',
  })
  @ApiResponse({ status: 200, type: UserProfileDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto })
  async getMe(
    @CurrentUser() user: AuthenticatedUser,
    @Headers('x-company-id') companyId?: string,
  ): Promise<UserProfileDto> {
    return this.authService.getMe(user, companyId);
  }

  @Post('switch-company')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Switch active company context (Multi-Company Admin & Super Admin)',
    description:
      'Switches the active company for the current user (supports Super Admin mobile company switching and multi-company admins) and issues an updated company-scoped access token.',
  })
  @ApiResponse({ status: 200, type: SwitchCompanyResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto, description: 'No active access to target company' })
  async switchCompany(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SwitchCompanyDto,
  ): Promise<SwitchCompanyResponseDto> {
    return this.authService.switchCompany(user, dto);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Change current user password',
    description: 'Updates password and revokes existing refresh tokens so other sessions must re-authenticate.',
  })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<MessageResponseDto> {
    await this.authService.changePassword(user.id, dto);
    return { message: 'Password updated successfully' };
  }
}
