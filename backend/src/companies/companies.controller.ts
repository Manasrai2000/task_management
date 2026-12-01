import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { RequireSuperAdmin } from '../common/decorators/require-super-admin.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import { MembershipResponseDto } from '../memberships/dto/membership-response.dto';
import { CompaniesService } from './companies.service';
import { AssignCompanyAdminDto } from './dto/assign-company-admin.dto';
import { CompanyResponseDto, CompanySettingsDto } from './dto/company-response.dto';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanySettingsDto } from './dto/update-company-settings.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';

@ApiTags('Companies')
@ApiBearerAuth('JWT-auth')
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Post()
  @RequireSuperAdmin()
  @ApiOperation({
    summary: 'Create a new company (Super Admin only)',
    description: 'Creates a tenant company with default analytics & workflow settings (Sec 3.1).',
  })
  @ApiResponse({ status: 201, type: CompanyResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto, description: 'Super Admin required' })
  @ApiResponse({ status: 409, type: ErrorResponseDto, description: 'Company slug already exists' })
  async create(@Body() dto: CreateCompanyDto): Promise<CompanyResponseDto> {
    return this.companiesService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List accessible companies (Company Switcher)',
    description:
      'Returns all companies for Super Admin, or all active companies the current user belongs to.',
  })
  @ApiResponse({ status: 200, type: [CompanyResponseDto] })
  async findAccessible(@CurrentUser() user: AuthenticatedUser): Promise<CompanyResponseDto[]> {
    return this.companiesService.findAccessible(user);
  }

  @Get(':companyId')
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Get company details by ID' })
  @ApiResponse({ status: 200, type: CompanyResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  @ApiResponse({ status: 404, type: ErrorResponseDto })
  async findOne(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CompanyResponseDto> {
    return this.companiesService.findOne(companyId, user);
  }

  @Patch(':companyId')
  @RequireSuperAdmin()
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({ summary: 'Update or activate/deactivate a company (Super Admin only)' })
  @ApiResponse({ status: 200, type: CompanyResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async update(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: UpdateCompanyDto,
  ): Promise<CompanyResponseDto> {
    return this.companiesService.update(companyId, dto);
  }

  @Post(':companyId/admins')
  @RequireSuperAdmin()
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Assign a Company Admin to a company (Super Admin only)',
    description:
      'Creates or promotes a user to COMPANY_ADMIN in the specified company (Sec 2 & Sec 3.2).',
  })
  @ApiResponse({ status: 201, type: MembershipResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async assignCompanyAdmin(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: AssignCompanyAdminDto,
  ) {
    return this.companiesService.assignCompanyAdmin(companyId, dto);
  }

  @Get(':companyId/settings')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Get company workflow & analytics settings (Company Admin / Super Admin)',
  })
  @ApiResponse({ status: 200, type: CompanySettingsDto })
  async getSettings(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.companiesService.getSettings(companyId);
  }

  @Patch(':companyId/settings')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Update company workflow & analytics settings (Company Admin / Super Admin)',
    description:
      'Configures early completion hours (FAQ #1), timeliness score weights (FAQ #5), ranking threshold, project creation permissions, and daily summary hour.',
  })
  @ApiResponse({ status: 200, type: CompanySettingsDto })
  async updateSettings(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: UpdateCompanySettingsDto,
  ) {
    return this.companiesService.updateSettings(companyId, dto);
  }

  @Post(':companyId/settings/test-slack')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Send a test message to configured Slack webhook URL',
  })
  async testSlackWebhook(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.companiesService.testSlackWebhook(companyId);
  }
}
