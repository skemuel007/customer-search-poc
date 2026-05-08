import { Injectable, Logger, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger("HTTP");

  use(req: Request, res: Response, next: NextFunction): void {
    const { method, originalUrl } = req;
    const startMs = Date.now();

    res.on("finish", () => {
      const { statusCode } = res;
      const ms = Date.now() - startMs;
      const level = statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "log";
      this.logger[level](`${method} ${originalUrl} ${statusCode} +${ms}ms`);
    });

    next();
  }
}
