import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { mongoEnabled, storagePmsMongoUri } from './db-uri.js';
import {
  EntityPersistenceService,
  NoopEntityPersistence,
} from './persistence/entity-persistence.service.js';
import { MONGOOSE_ENTITY_FEATURES } from './persistence/entity-definitions.js';
import {
  OpsMetaSingleton,
  OpsMetaSingletonSchema,
  StaffUserSingleton,
  StaffUserSingletonSchema,
} from './persistence/singleton.schemas.js';
import {
  AppRuntimeDocument,
  AppRuntimeSchema,
} from './schemas/app-runtime.schema.js';
import { BookingsRepository } from './repositories/bookings.repository.js';
import { CustomersRepository } from './repositories/customers.repository.js';
import { InvoicesRepository } from './repositories/invoices.repository.js';
import { LotsRepository } from './repositories/lots.repository.js';
import { DatabaseScopeGuard } from './database-scope.guard.js';
import { PMS_DB_NAME } from './db-uri.js';

const ENTITY_REPOSITORIES = [
  CustomersRepository,
  LotsRepository,
  BookingsRepository,
  InvoicesRepository,
];

@Module({})
export class DatabaseModule {
  static forRoot(): DynamicModule {
    if (!mongoEnabled()) {
      return {
        module: DatabaseModule,
        providers: [
          { provide: EntityPersistenceService, useClass: NoopEntityPersistence },
        ],
        exports: [EntityPersistenceService],
      };
    }

    const uri = storagePmsMongoUri(process.env.DB_URI)!;

    return {
      module: DatabaseModule,
      imports: [
        MongooseModule.forRoot(uri, {
          dbName: PMS_DB_NAME,
          autoIndex: true,
          serverSelectionTimeoutMS: 10_000,
        }),
        MongooseModule.forFeature([
          ...MONGOOSE_ENTITY_FEATURES,
          { name: StaffUserSingleton.name, schema: StaffUserSingletonSchema },
          { name: OpsMetaSingleton.name, schema: OpsMetaSingletonSchema },
          { name: AppRuntimeDocument.name, schema: AppRuntimeSchema },
        ]),
      ],
      providers: [
        DatabaseScopeGuard,
        EntityPersistenceService,
        ...ENTITY_REPOSITORIES,
      ],
      exports: [
        EntityPersistenceService,
        MongooseModule,
        ...ENTITY_REPOSITORIES,
      ],
    };
  }
}