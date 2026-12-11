import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { IntegrationAuthGuard } from './guards/integration-auth.guard';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { PlatformIntegrationsController } from './platform-integrations.controller';

@Module({
  imports: [JwtModule.register({})],
  controllers: [IntegrationsController, PlatformIntegrationsController],
  providers: [IntegrationsService, IntegrationAuthGuard],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
