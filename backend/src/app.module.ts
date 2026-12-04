import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { CommonModule } from './common/common.module';
import { RequestCorrelationMiddleware } from './common/middleware/request-correlation.middleware';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { NutritionModule } from './nutrition/nutrition.module';
import { WorkoutsModule } from './workouts/workouts.module';
import { AiModule } from './ai/ai.module';
import { FoodsModule } from './foods/foods.module';
import { ExercisesModule } from './exercises/exercises.module';
import { ActivityModule } from './activity/activity.module';
import { ProgressModule } from './progress/progress.module';
import { HabitsModule } from './habits/habits.module';
import { RecoveryModule } from './recovery/recovery.module';
import { TransformationModule } from './transformation/transformation.module';
import { MealPlansModule } from './meal-plans/meal-plans.module';
import { ReportsModule } from './reports/reports.module';
import { NotificationsModule } from './notifications/notifications.module';
import { WearablesModule } from './wearables/wearables.module';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CommonModule,
    AuthModule,
    UsersModule,
    NutritionModule,
    FoodsModule,
    ExercisesModule,
    WorkoutsModule,
    ActivityModule,
    ProgressModule,
    HabitsModule,
    RecoveryModule,
    TransformationModule,
    MealPlansModule,
    ReportsModule,
    NotificationsModule,
    WearablesModule,
    AdminModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestCorrelationMiddleware).forRoutes('*');
  }
}
