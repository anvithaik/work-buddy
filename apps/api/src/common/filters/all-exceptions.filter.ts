import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';

// Shape of EVERY error the API sends back. The frontend can always
// read `message` to show the user, and `errors` for form field problems.
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  code?: string; // e.g. "REGISTRATION_REQUIRED" — the frontend reacts to this
  errors?: string[];
  path: string;
  timestamp: string;
}

// @Catch() with no arguments = catch EVERYTHING, not only HTTP errors.
// This guarantees no error escapes without a proper response and a log line.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();

    let statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong on our side. Please try again.';
    let errors: string[] | undefined;
    let code: string | undefined;

    if (exception instanceof HttpException) {
      // Errors we threw on purpose, e.g. new NotFoundException('Worker not found')
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      const raw = typeof body === 'string' ? body : (body as { message?: unknown }).message;
      const rawCode = typeof body === 'object' ? (body as { code?: unknown }).code : undefined;
      if (typeof rawCode === 'string') code = rawCode;
      if (Array.isArray(raw)) {
        // Validation errors come as a list: ["name: Name must be at least 2 characters", ...]
        errors = raw.map(String);
        message = 'Please correct the highlighted fields.';
      } else if (typeof raw === 'string') {
        message = raw;
      }
    } else if (isDuplicateKeyError(exception)) {
      statusCode = HttpStatus.CONFLICT;
      message = 'This record already exists.';
    } else if (exception instanceof MongooseError.CastError) {
      // e.g. /workers/abc where "abc" is not a valid id
      statusCode = HttpStatus.BAD_REQUEST;
      message = `Invalid value for ${exception.path}.`;
    } else if (exception instanceof MongooseError.ValidationError) {
      statusCode = HttpStatus.BAD_REQUEST;
      errors = Object.values(exception.errors).map((e) => e.message);
      message = 'Please correct the highlighted fields.';
    }

    // Log every error. 5xx = our bug → full stack trace. 4xx = user mistake → one line.
    const line = `${req.method} ${req.originalUrl} → ${statusCode}`;
    if (statusCode >= 500) {
      this.logger.error(line, exception instanceof Error ? exception.stack : String(exception));
    } else {
      this.logger.warn(`${line}: ${errors ? errors.join('; ') : message}`);
    }

    const body: ApiErrorBody = {
      statusCode,
      message,
      ...(code && { code }),
      ...(errors && { errors }),
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
    };
    res.status(statusCode).json(body);
  }
}

// MongoDB error code 11000 = a unique field (like email) already exists.
function isDuplicateKeyError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 11000;
}
