import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { IdempotencyService } from '../common/services/idempotency.service';
import { MAX_PROGRESS_PHOTO_BYTES } from './domain/image-sanitizer';
import {
  LogMeasurementDto,
  LogWeightDto,
  MeasurementQueryDto,
  PhotoFileQueryDto,
  PhotosQueryDto,
  UploadProgressPhotoDto,
  WeightRangeQueryDto,
} from './dto/progress.dto';
import { ProgressService } from './progress.service';

@ApiTags('Progress')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ThrottlerGuard)
@Controller('api/v1/progress')
export class ProgressController {
  constructor(
    private readonly progressService: ProgressService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  @ApiOperation({ summary: 'Get body transformation overview metrics' })
  @Get('overview')
  getOverview(@CurrentUser('id') userId: string) {
    return this.progressService.getOverview(userId);
  }

  @ApiOperation({ summary: 'Get chronological daily weight logs & 7-day moving average' })
  @Get('weight')
  getWeightTrend(
    @CurrentUser('id') userId: string,
    @Query() query: WeightRangeQueryDto,
  ) {
    return this.progressService.getWeightTrend(userId, query.range ?? '30d');
  }

  @ApiOperation({ summary: 'Log or update daily body weight' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('weight')
  logWeight(
    @CurrentUser('id') userId: string,
    @Body() dto: LogWeightDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      `LOG_WEIGHT_${dto.date ?? 'today'}`,
      dto,
      () => this.progressService.logWeight(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an owned weight log' })
  @Delete('weight/:id')
  deleteWeight(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.progressService.deleteWeight(userId, id);
  }

  @ApiOperation({ summary: 'Get body circumference measurements & baseline deltas' })
  @Get('measurements')
  getMeasurements(
    @CurrentUser('id') userId: string,
    @Query() query: MeasurementQueryDto,
  ) {
    return this.progressService.getMeasurements(userId, query.limit ?? 20);
  }

  @ApiOperation({ summary: 'Log body circumference measurements & optional Navy BF estimate' })
  @ApiHeader({ name: 'x-idempotency-key', required: false })
  @Post('measurements')
  logMeasurement(
    @CurrentUser('id') userId: string,
    @Body() dto: LogMeasurementDto,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return this.idempotencyService.processIdempotentOperation(
      userId,
      idempotencyKey,
      'LOG_BODY_MEASUREMENT',
      dto,
      () => this.progressService.logMeasurement(userId, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an owned body measurement entry' })
  @Delete('measurements/:id')
  deleteMeasurement(
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.progressService.deleteMeasurement(userId, id);
  }

  @ApiOperation({ summary: 'List owned private progress photos with fresh signed URLs' })
  @Get('photos')
  listPhotos(
    @CurrentUser('id') userId: string,
    @Query() query: PhotosQueryDto,
  ) {
    return this.progressService.listProgressPhotos(userId, query.angle);
  }

  @ApiOperation({ summary: 'Upload private progress photo (EXIF stripped, <=5 MB JPEG/PNG/WebP)' })
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('photos')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: MAX_PROGRESS_PHOTO_BYTES, files: 1, fields: 10 },
    }),
  )
  uploadPhoto(
    @CurrentUser('id') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadProgressPhotoDto,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Progress photo image file is required');
    }
    return this.progressService.uploadProgressPhoto(userId, file, dto);
  }

  @ApiOperation({ summary: 'Stream EXIF-stripped private progress photo via short-lived HMAC signed URL' })
  @Get('photos/:photoId/file')
  async getSignedPhotoFile(
    @CurrentUser('id') userId: string,
    @Param('photoId', new ParseUUIDPipe()) photoId: string,
    @Query() query: PhotoFileQueryDto,
    @Res() res: Response,
  ) {
    const file = await this.progressService.getSignedPhotoFile(
      userId,
      photoId,
      query.expires,
      query.sig,
    );

    res.set({
      'Content-Type': file.mimeType,
      'Content-Length': String(file.buffer.byteLength),
      'Cache-Control': 'no-store, private',
      Pragma: 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Disposition': `inline; filename="${file.filename}"`,
    });

    res.send(file.buffer);
  }

  @ApiOperation({ summary: 'Delete an owned private progress photo' })
  @Delete('photos/:photoId')
  deletePhoto(
    @CurrentUser('id') userId: string,
    @Param('photoId', new ParseUUIDPipe()) photoId: string,
  ) {
    return this.progressService.deleteProgressPhoto(userId, photoId);
  }
}
