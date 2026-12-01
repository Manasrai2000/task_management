import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequireSuperAdmin } from '../common/decorators/require-super-admin.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import {
  PlatformOverviewDto,
  PlatformUserItemDto,
  PlatformUsersQueryDto,
  UpdatePlatformUserDto,
} from './dto/platform.dto';
import { PlatformService } from './platform.service';

@ApiTags('Platform (Super Admin)')
@Controller()
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Service & PostgreSQL health check' })
  @ApiResponse({ status: 200 })
  async health() {
    return this.platformService.health();
  }

  @Get('platform/overview')
  @ApiBearerAuth('JWT-auth')
  @RequireSuperAdmin()
  @ApiOperation({
    summary: 'Cross-company platform overview & tenant health metrics (Super Admin only)',
  })
  @ApiResponse({ status: 200, type: PlatformOverviewDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async getOverview(): Promise<PlatformOverviewDto> {
    return this.platformService.getOverview();
  }

  @Get('platform/users')
  @ApiBearerAuth('JWT-auth')
  @RequireSuperAdmin()
  @ApiOperation({
    summary: 'List all platform users and their multi-company memberships (Super Admin only)',
  })
  @ApiResponse({ status: 200, type: [PlatformUserItemDto] })
  async listUsers(@Query() query: PlatformUsersQueryDto): Promise<PlatformUserItemDto[]> {
    return this.platformService.listUsers(query);
  }

  @Patch('platform/users/:userId')
  @ApiBearerAuth('JWT-auth')
  @RequireSuperAdmin()
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiOperation({
    summary: 'Activate/deactivate a user globally or grant/revoke Super Admin (Super Admin only)',
  })
  @ApiResponse({ status: 200, type: PlatformUserItemDto })
  async updateUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdatePlatformUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<PlatformUserItemDto> {
    return this.platformService.updateUser(userId, dto, actor);
  }
}
