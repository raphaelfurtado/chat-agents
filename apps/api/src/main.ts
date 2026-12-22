// Must stay the first import: OpenTelemetry patches `http` and Express before Nest loads them.
import "./instrumentation";
import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { API_PREFIX, configureApp } from "./app.setup";
import { AppLogger } from "./modules/shared/telemetry/app-logger";

async function bootstrap(): Promise<void> {
  const app = configureApp(await NestFactory.create(AppModule, { bufferLogs: true }));
  app.useLogger(new AppLogger());
  const port = Number(process.env.PORT ?? 3000);

  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/${API_PREFIX}`, "Bootstrap");
}

void bootstrap();
