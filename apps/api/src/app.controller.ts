import { Controller, Get } from '@nestjs/common';
import { DataStoreService } from './data/data-store.service.js';
import { Public } from './auth/decorators/public.decorator.js';
import { mongoEnabled } from './database/db-uri.js';

@Controller()
export class AppController {
  constructor(private readonly store: DataStoreService) {}

  @Public()
  @Get('health')
  health() {
    return {
      ok: true,
      database: mongoEnabled()
        ? this.store.mongoConnected()
          ? 'storage_pms_entities'
          : 'storage_pms_pending'
        : 'local_file',
    };
  }
}
