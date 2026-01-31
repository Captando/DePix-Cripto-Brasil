export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 400,
    code: string = 'BAD_REQUEST',
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;

    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, message: string) {
    super(`${service}: ${message}`, 502, 'EXTERNAL_SERVICE_ERROR');
  }
}

export class InsufficientFundsError extends AppError {
  constructor() {
    super('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
  }
}

export class LimitExceededError extends AppError {
  constructor(limitType: 'daily' | 'monthly') {
    super(`${limitType} limit exceeded`, 400, 'LIMIT_EXCEEDED');
  }
}

export class QuoteExpiredError extends AppError {
  constructor() {
    super('Quote expired', 400, 'QUOTE_EXPIRED');
  }
}

export class TransactionExpiredError extends AppError {
  constructor() {
    super('Transaction expired', 400, 'TRANSACTION_EXPIRED');
  }
}
