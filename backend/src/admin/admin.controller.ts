import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { AdminService, type AdminActor } from './admin.service';
import {
  AdminAiUsageQueryDto,
  AdminAuditLogsQueryDto,
  AdminCreateExerciseDto,
  AdminCreateFoodDto,
  AdminExercisesQueryDto,
  AdminFoodsQueryDto,
  AdminUpdateExerciseDto,
  AdminUpdateFoodDto,
  AdminUpdateUserDto,
  AdminUsersQueryDto,
} from './dto/admin.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, UserThrottlerGuard)
@Roles(UserRole.ADMIN)
@Controller('api/v1/admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get platform KPI overview, DB readiness, and 24h/30d AI telemetry' })
  getOverview() {
    return this.adminService.getOverview();
  }

  @Get('users')
  @ApiOperation({ summary: 'Search and paginate user accounts for RBAC/plan governance' })
  listUsers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Update user planTier, role, or soft-delete/restore state' })
  updateUser(
    @CurrentUser() actor: AdminActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.adminService.updateUser(actor, id, dto);
  }

  @Get('foods')
  @ApiOperation({ summary: 'List global and community custom FoodCatalogItem entries' })
  listFoods(@Query() query: AdminFoodsQueryDto) {
    return this.adminService.listFoods(query);
  }

  @Post('foods')
  @ApiOperation({ summary: 'Create a curated verified global FoodCatalogItem' })
  createFood(@CurrentUser() actor: AdminActor, @Body() dto: AdminCreateFoodDto) {
    return this.adminService.createGlobalFood(actor, dto);
  }

  @Patch('foods/:id')
  @ApiOperation({ summary: 'Update, verify, or promote a FoodCatalogItem to global catalog' })
  updateFood(
    @CurrentUser() actor: AdminActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateFoodDto,
  ) {
    return this.adminService.updateFood(actor, id, dto);
  }

  @Delete('foods/:id')
  @ApiOperation({ summary: 'Remove a FoodCatalogItem cleanly' })
  deleteFood(
    @CurrentUser() actor: AdminActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminService.deleteFood(actor, id);
  }

  @Get('exercises')
  @ApiOperation({ summary: 'List global and custom ExerciseCatalogItem entries' })
  listExercises(@Query() query: AdminExercisesQueryDto) {
    return this.adminService.listExercises(query);
  }

  @Post('exercises')
  @ApiOperation({ summary: 'Create a curated verified global ExerciseCatalogItem' })
  createExercise(
    @CurrentUser() actor: AdminActor,
    @Body() dto: AdminCreateExerciseDto,
  ) {
    return this.adminService.createGlobalExercise(actor, dto);
  }

  @Patch('exercises/:id')
  @ApiOperation({ summary: 'Update, verify, or promote an ExerciseCatalogItem to global catalog' })
  updateExercise(
    @CurrentUser() actor: AdminActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateExerciseDto,
  ) {
    return this.adminService.updateExercise(actor, id, dto);
  }

  @Delete('exercises/:id')
  @ApiOperation({ summary: 'Remove an ExerciseCatalogItem cleanly' })
  deleteExercise(
    @CurrentUser() actor: AdminActor,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminService.deleteExercise(actor, id);
  }

  @Get('ai-usage')
  @ApiOperation({ summary: 'Get aggregate AI requests, tokens, and estimated USD cost telemetry' })
  getAiUsage(@Query() query: AdminAiUsageQueryDto) {
    return this.adminService.getAiUsageTelemetry(query);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'List immutable AdminAuditLog entries' })
  listAuditLogs(@Query() query: AdminAuditLogsQueryDto) {
    return this.adminService.listAuditLogs(query);
  }
}
