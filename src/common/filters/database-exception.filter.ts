import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  catch(exception: QueryFailedError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    const driverError = exception.driverError as any;

    // PostgreSQL unique violation error code
    if (driverError && driverError.code === '23505') {
      status = HttpStatus.CONFLICT;
      message = 'Duplicate entry found';
      
      // Try to extract a cleaner message from the driver error
      if (driverError.detail) {
        message = driverError.detail;
      }
    }

    response.status(status).json({
      statusCode: status,
      message: message,
      error: 'Conflict',
    });
  }
}
