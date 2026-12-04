import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType, PushPlatform } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class WebPushKeysDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  p256dh!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  auth!: string;
}

export class RegisterWebPushDto {
  @ApiProperty({ example: 'https://fcm.googleapis.com/fcm/send/...' })
  @IsString()
  @IsNotEmpty()
  endpoint!: string;

  @ApiProperty({ type: WebPushKeysDto })
  @ValidateNested()
  @Type(() => WebPushKeysDto)
  keys!: WebPushKeysDto;

  @ApiPropertyOptional({ example: 'Chrome on MacBook Pro' })
  @IsOptional()
  @IsString()
  deviceLabel?: string;
}

export class UnsubscribeWebPushDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  endpoint!: string;
}

export class RegisterPushDeviceDto {
  @ApiProperty({ enum: PushPlatform, example: PushPlatform.ANDROID_FCM })
  @IsEnum(PushPlatform)
  platform!: PushPlatform;

  @ApiProperty({ description: 'FCM or APNs device registration token' })
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiPropertyOptional({ example: 'Pixel 8 (Android)' })
  @IsOptional()
  @IsString()
  deviceLabel?: string;
}

export class UnregisterPushDeviceDto {
  @ApiProperty({ description: 'Token to deactivate on logout' })
  @IsString()
  @IsNotEmpty()
  token!: string;
}

export class UpdateNotificationPreferenceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  webPushEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  urgentOnly?: boolean;

  @ApiPropertyOptional({ enum: NotificationType, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(NotificationType, { each: true })
  mutedTypes?: NotificationType[];
}

export class PushConfigResponseDto {
  @ApiProperty()
  webPushEnabled!: boolean;

  @ApiPropertyOptional({ nullable: true })
  vapidPublicKey!: string | null;

  @ApiProperty()
  fcmEnabled!: boolean;
}

export class PushDeviceSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: PushPlatform })
  platform!: PushPlatform;

  @ApiPropertyOptional({ nullable: true })
  deviceLabel!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  lastUsedAt!: Date;
}

export class NotificationPreferenceResponseDto {
  @ApiProperty()
  pushEnabled!: boolean;

  @ApiProperty()
  webPushEnabled!: boolean;

  @ApiProperty()
  urgentOnly!: boolean;

  @ApiProperty({ enum: NotificationType, isArray: true })
  mutedTypes!: NotificationType[];

  @ApiProperty({ type: [PushDeviceSummaryDto] })
  devices!: PushDeviceSummaryDto[];
}

export class PushTestResponseDto {
  @ApiProperty()
  sentCount!: number;

  @ApiProperty()
  failedCount!: number;

  @ApiProperty()
  totalDevices!: number;
}
