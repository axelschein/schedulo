import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix("api/v1");
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? "http://localhost:3010",
    credentials: true,
  });

  const port = Number(process.env.PORT ?? 3011);
  await app.listen(port, process.env.HOST ?? "0.0.0.0");
}

void bootstrap();
