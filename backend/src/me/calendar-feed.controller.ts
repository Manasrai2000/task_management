import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { MeService } from './me.service';

@ApiTags('Personal Workspace')
@Controller('calendar')
export class CalendarFeedController {
  constructor(private readonly meService: MeService) {}

  @Public()
  @Get('feed.ics')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @ApiQuery({ name: 'token', required: true })
  @ApiOperation({
    summary: 'Public HMAC-signed iCalendar (.ics) subscription feed for Apple/Google Calendar',
  })
  async getSignedFeed(@Query('token') token: string): Promise<string> {
    return this.meService.buildIcalFromToken(token);
  }
}
