import { ERROR_CODES, ErrorCode } from "../config/constants";

export interface FieldError {
  field: string;
  message: string;
}

class CustomError extends Error {
  statusCode: number;
  errorCode: ErrorCode;
  errors?: FieldError[] | undefined;
  isOperationalError: boolean;

  constructor(
    statusCode: number,
    message: string,
    errorCode: ErrorCode = ERROR_CODES.INTERNAL_ERROR,
    errors?: FieldError[],
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.errors = errors;
    this.isOperationalError = statusCode >= 400 && statusCode < 500;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export default CustomError;
