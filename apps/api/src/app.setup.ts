import type { INestApplication } from "@nestjs/common";

export const API_PREFIX = "api/v1";

/**
 * Applies the HTTP setup shared by the runtime (`main.ts`) and the tests,
 * so every endpoint is served under the versioned prefix.
 */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix(API_PREFIX);

  return app;
}
