import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { PublicService, PublicStatsResponse } from './public.service';

@ApiTags('public')
@Controller('public')
@UseGuards(ThrottlerGuard)
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('stats')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Header('Cache-Control', 'public, max-age=600')
  @ApiOperation({
    summary: 'Get public aggregate platform counts and free-tier limits',
  })
  @ApiResponse({
    status: 200,
    description: 'Aggregate platform metrics and free-tier system limits',
  })
  async getStats(): Promise<PublicStatsResponse> {
    return this.publicService.getStats();
  }
}
