import type { CustomerLogger } from "./types";

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error) || "An unknown error occurred";
}

type Success<T> = {
  data: T;
  error: null;
};

type Failure<E> = {
  data: null;
  error: E;
};

type Result<T, E = Error> = Success<T> | Failure<E>;

export async function tryCatch<T, E = Error>(promise: Promise<T>): Promise<Result<T, E>> {
  try {
    const data = await promise;
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as E };
  }
}

export class VerboseLogger {
  private readonly verbose?: boolean;
  private readonly logger?: CustomerLogger;

  constructor(verbose?: boolean, logger?: CustomerLogger) {
    this.verbose = verbose;
    this.logger = logger;
  }

  info(message: string, ...args: any[]) {
    if (!this.verbose) {
      return;
    }
    if (this.logger) {
      this.logger.info(message, ...args);
    } else {
      console.log(message, ...args);
    }
  }

  warn(message: string, ...args: any[]) {
    if (!this.verbose) {
      return;
    }
    if (this.logger) {
      this.logger.warn(message, ...args);
    } else {
      console.warn(message, ...args);
    }
  }

  error(message: string, ...args: any[]) {
    if (!this.verbose) {
      return;
    }
    if (this.logger) {
      this.logger.error(message, ...args);
    } else {
      console.error(message, ...args);
    }
  }
}
