import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('System')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'API root welcome endpoint' })
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  @ApiOperation({ summary: 'Health check operational status' })
  @ApiResponse({ status: 200, description: 'Service operational' })
  getHealth() {
    return this.appService.getHealth();
  }

  @Get('health/readiness')
  @ApiOperation({ summary: 'Readiness check verifying database connectivity' })
  @ApiResponse({ status: 200, description: 'Database connected and ready' })
  @ApiResponse({ status: 503, description: 'Database disconnected or unavailable' })
  getReadiness() {
    return this.appService.getReadiness();
  }
}
