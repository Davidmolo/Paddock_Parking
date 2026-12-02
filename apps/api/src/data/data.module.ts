import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { EntityPersistenceService } from '../database/persistence/entity-persistence.service.js';
import { DataStoreService } from './data-store.service.js';

@Global()
@Module({
  imports: [DatabaseModule.forRoot()],
  providers: [
    {
      provide: DataStoreService,
      useFactory: (repo: EntityPersistenceService) =>
        DataStoreService.bootstrap(repo),
      inject: [EntityPersistenceService],
    },
  ],
  exports: [DataStoreService],
})
export class DataModule {}