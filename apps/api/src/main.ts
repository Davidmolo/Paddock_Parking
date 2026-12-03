import './load-env.js';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { requireMongoInProduction } from './database/db-uri.js';
import { DataStoreService } from './data/data-store.service.js';
import { uploadsRoot } from './storage/uploads-root.js';
import { registerCarlUploadGuard } from './uploads/carl-upload-guard.js';
import { registerUploadsS3Fallback } from './uploads/serve-uploads-fallback.js';

requireMongoInProduction();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.useBodyParser('json', { limit: '4mb' });
  app.useBodyParser('urlencoded', { limit: '4mb', extended: true });
  const corsOrigin = process.env.CORS_ORIGIN?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigin?.length
      ? corsOrigin
      : [
          'http://localhost:3000',
          'http://localhost:3001',
          'http://localhost:3002',
          'http://127.0.0.1:3000',
          'http://127.0.0.1:3001',
          'http://127.0.0.1:3002',
        ],
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  const uploadsDir = uploadsRoot();
  registerCarlUploadGuard(app, app.get(DataStoreService));
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });
  registerUploadsS3Fallback(app);
  const port = Number(process.env.PORT ?? 4001);
  await app.listen(port);
  console.log(`Phoenix Storage Yards API listening on http://localhost:${port}`);
}
await bootstrap();
