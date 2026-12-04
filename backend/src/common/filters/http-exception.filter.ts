import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = 'INTERNAL_SERVER_ERROR';
    let domainCode: string | undefined;
    let errorMessage: string | string[] = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        errorMessage = res;
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, any>;
        if (typeof resObj.code === 'string' && resObj.code.trim()) {
          domainCode = resObj.code.trim();
        }
        if (resObj.message) {
          errorMessage = resObj.message;
        } else if (resObj.error && typeof resObj.error === 'string') {
          errorMessage = resObj.error;
        }
      }

      switch (status) {
        case HttpStatus.BAD_REQUEST:
          errorCode = 'BAD_REQUEST';
          break;
        case HttpStatus.UNAUTHORIZED:
          errorCode = 'UNAUTHORIZED';
          break;
        case HttpStatus.FORBIDDEN:
          errorCode = 'FORBIDDEN';
          break;
        case HttpStatus.NOT_FOUND:
          errorCode = 'NOT_FOUND';
          break;
        case HttpStatus.CONFLICT:
          errorCode = 'CONFLICT';
          break;
        case HttpStatus.TOO_MANY_REQUESTS:
          errorCode = 'TOO_MANY_REQUESTS';
          break;
        default:
          errorCode = `HTTP_ERROR_${status}`;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          status = HttpStatus.CONFLICT;
          errorCode = 'UNIQUE_CONSTRAINT_VIOLATION';
          errorMessage = 'A record with this unique attribute already exists.';
          break;
        case 'P2025':
          status = HttpStatus.NOT_FOUND;
          errorCode = 'RECORD_NOT_FOUND';
          errorMessage = 'The requested record was not found.';
          break;
        case 'P2003':
          status = HttpStatus.BAD_REQUEST;
          errorCode = 'FOREIGN_KEY_VIOLATION';
          errorMessage = 'Invalid reference to a related resource.';
          break;
        default:
          status = HttpStatus.BAD_REQUEST;
          errorCode = 'DATABASE_ERROR';
          errorMessage = 'Database operation failed.';
      }
      this.logger.error(`Prisma error [${exception.code}]: ${exception.message}`);
    } else if (
      typeof exception === 'object' &&
      exception !== null &&
      ((exception as any).type === 'entity.too.large' ||
        (exception as any).status === HttpStatus.PAYLOAD_TOO_LARGE ||
        (exception as any).statusCode === HttpStatus.PAYLOAD_TOO_LARGE)
    ) {
      status = HttpStatus.PAYLOAD_TOO_LARGE;
      errorCode = 'PAYLOAD_TOO_LARGE';
      errorMessage = 'Request payload exceeds allowed limit.';
    } else {
      this.logger.error('Unhandled Exception:', exception);
    }

    response.status(status).json({
      statusCode: status,
      error: {
        code: errorCode,
        ...(domainCode ? { domainCode } : {}),
        message: errorMessage,
      },
      ...(request?.requestId ? { requestId: request.requestId } : {}),
      timestamp: new Date().toISOString(),
    });
  }
}
