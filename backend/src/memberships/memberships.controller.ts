import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CompanyRole, RecordStatus } from '@prisma/client';
import { CrmPermission } from '../common/constants/crm-permissions.constants';
import { PERMISSIONS_MATRIX } from '../common/constants/roles.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequireCompanyRoles } from '../common/decorators/require-company-roles.decorator';
import { RequireCrmPermissions } from '../common/decorators/require-crm-permissions.decorator';
import { RequireSuperAdmin } from '../common/decorators/require-super-admin.decorator';
import { ErrorResponseDto } from '../common/dto/error-response.dto';
import { AuthenticatedUser } from '../common/interfaces/auth-context.interface';
import { CreateMemberDto } from './dto/create-member.dto';
import { MembershipResponseDto } from './dto/membership-response.dto';
import { UpdateMemberCrmAccessDto } from './dto/update-member-crm-access.dto';
import { UpdateMemberManagerDto } from './dto/update-member-manager.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateMemberStatusDto } from './dto/update-member-status.dto';
import { MembershipsService } from './memberships.service';

@ApiTags('Memberships & Roles')
@ApiBearerAuth('JWT-auth')
@Controller()
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @Post('companies/:companyId/members')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiOperation({
    summary: 'Add an employee to a company (Company Admin or Super Admin)',
    description:
      'Onboards a new or existing user into the company. Only Super Admin may assign COMPANY_ADMIN role (Sec 2 & Sec 3.3).',
  })
  @ApiResponse({ status: 201, type: MembershipResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  @ApiResponse({ status: 409, type: ErrorResponseDto })
  async addMember(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: CreateMemberDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.membershipsService.addMember(companyId, dto, actor);
  }

  @Get('companies/:companyId/members')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN, CompanyRole.EMPLOYEE)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiQuery({ name: 'status', required: false, enum: RecordStatus })
  @ApiQuery({ name: 'role', required: false, enum: CompanyRole })
  @ApiOperation({ summary: 'List company employees and admins' })
  @ApiResponse({ status: 200, type: [MembershipResponseDto] })
  async listMembers(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query('status') status?: RecordStatus,
    @Query('role') role?: CompanyRole,
  ) {
    return this.membershipsService.listMembers(companyId, { status, role });
  }

  @Patch('companies/:companyId/members/:membershipId/role')
  @RequireSuperAdmin()
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'membershipId', format: 'uuid' })
  @ApiOperation({
    summary: 'Update member company role (Super Admin only)',
    description: 'Promotes or demotes between COMPANY_ADMIN and EMPLOYEE (Sec 2).',
  })
  @ApiResponse({ status: 200, type: MembershipResponseDto })
  @ApiResponse({ status: 403, type: ErrorResponseDto })
  async updateRole(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.membershipsService.updateRole(companyId, membershipId, dto);
  }

  @Patch('companies/:companyId/members/:membershipId/manager')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'membershipId', format: 'uuid' })
  @ApiOperation({
    summary: 'Assign or clear an employee reporting manager (Company Admin / Super Admin)',
    description:
      'Sets reporting manager within the same company, or clears it to fall back to Company Admin (Sec 3.5).',
  })
  @ApiResponse({ status: 200, type: MembershipResponseDto })
  async updateManager(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateMemberManagerDto,
  ) {
    return this.membershipsService.updateManager(companyId, membershipId, dto);
  }

  @Patch('companies/:companyId/members/:membershipId/status')
  @RequireCompanyRoles(CompanyRole.COMPANY_ADMIN)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'membershipId', format: 'uuid' })
  @ApiOperation({
    summary: 'Activate or deactivate an employee membership (Company Admin / Super Admin)',
    description:
      'Deactivated employees keep historical tasks/analytics, cannot log into the company, and their direct reports fall back to Company Admin (Sec 3.3 & 3.5).',
  })
  @ApiResponse({ status: 200, type: MembershipResponseDto })
  async updateStatus(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateMemberStatusDto,
  ) {
    return this.membershipsService.updateStatus(companyId, membershipId, dto);
  }

  @Patch('companies/:companyId/members/:membershipId/crm-access')
  @RequireCrmPermissions(CrmPermission.CRM_MANAGE_ACCESS)
  @ApiParam({ name: 'companyId', format: 'uuid' })
  @ApiParam({ name: 'membershipId', format: 'uuid' })
  @ApiOperation({
    summary: 'Grant, update, or revoke LeadFlow CRM permissions for a member account',
    description:
      'Restricted to Super Admin or accounts holding crm.manage_access. Default for all accounts is zero CRM access.',
  })
  @ApiResponse({ status: 200, type: MembershipResponseDto })
  async updateCrmAccess(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('membershipId', ParseUUIDPipe) membershipId: string,
    @Body() dto: UpdateMemberCrmAccessDto,
  ) {
    return this.membershipsService.updateCrmAccess(companyId, membershipId, dto);
  }

  @Get('roles/permissions-matrix')
  @ApiOperation({
    summary: 'Get platform, company, and contextual RBAC permissions matrix',
    description:
      'Returns the authoritative capability matrix used across Super Admin, Company Admin, Project Owner, and Employee roles.',
  })
  @ApiResponse({ status: 200, description: 'Structured RBAC capability matrix' })
  getPermissionsMatrix() {
    return {
      roles: ['SUPER_ADMIN', 'COMPANY_ADMIN', 'PROJECT_OWNER', 'EMPLOYEE'],
      capabilities: PERMISSIONS_MATRIX,
    };
  }
}
