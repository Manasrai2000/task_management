import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import {
  NotificationPreferenceResponseDto,
  PushConfigResponseDto,
  PushTestResponseDto,
  RegisterPushDeviceDto,
  RegisterWebPushDto,
  UnregisterPushDeviceDto,
  UnsubscribeWebPushDto,
  UpdateNotificationPreferenceDto,
} from './dto/push.dto';
import { PushService } from './push.service';

@ApiTags('Push Notifications')
@ApiBearerAuth('JWT-auth')
@Controller('push')
export class PushController {
  constructor(private readonly pushService: PushService) {}

  @Get('config')
  @ApiOperation({
    summary: 'Get Web Push VAPID public key & server FCM/Web Push capabilities',
  })
  @ApiResponse({ status: 200, type: PushConfigResponseDto })
  getConfig(): PushConfigResponseDto {
    return this.pushService.getClientConfig();
  }

  @Post('web/subscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register or refresh a browser Web Push subscription' })
  async subscribeWeb(
    @Body() dto: RegisterWebPushDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    await this.pushService.registerWebSubscription(
      user.id,
      dto,
      req.headers['user-agent'],
    );
    return { message: 'Web push subscription registered' };
  }

  @Post('web/unsubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a browser Web Push subscription' })
  async unsubscribeWeb(
    @Body() dto: UnsubscribeWebPushDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.pushService.unregisterWebSubscription(user.id, dto.endpoint);
    return { message: 'Web push subscription removed' };
  }

  @Post('devices')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register native Android FCM / iOS push device token' })
  async registerDevice(
    @Body() dto: RegisterPushDeviceDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    await this.pushService.registerDevice(
      user.id,
      dto,
      req.headers['user-agent'],
    );
    return { message: 'Push device registered' };
  }

  @Delete('devices')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate native push device token on logout or toggle off' })
  async unregisterDevice(
    @Body() dto: UnregisterPushDeviceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.pushService.unregisterDevice(user.id, dto.token);
    return { message: 'Push device unregistered' };
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get current user push preferences & active devices' })
  @ApiResponse({ status: 200, type: NotificationPreferenceResponseDto })
  async getPreferences(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationPreferenceResponseDto> {
    return this.pushService.getPreferences(user.id);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update current user push notification preferences' })
  @ApiResponse({ status: 200, type: NotificationPreferenceResponseDto })
  async updatePreferences(
    @Body() dto: UpdateNotificationPreferenceDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationPreferenceResponseDto> {
    return this.pushService.updatePreferences(user.id, dto);
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a test push notification to all registered devices of current user' })
  @ApiResponse({ status: 200, type: PushTestResponseDto })
  async sendTest(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PushTestResponseDto> {
    return this.pushService.sendTestPush(user.id);
  }
}
