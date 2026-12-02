import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { assertPmsDatabaseOnly, mongoEnabled } from './db-uri.js';

@Injectable()
export class DatabaseScopeGuard implements OnModuleInit {
  private readonly log = new Logger(DatabaseScopeGuard.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async onModuleInit() {
    if (!mongoEnabled()) return;
    await this.connection.asPromise();
    assertPmsDatabaseOnly(this.connection);
    this.log.log(
      `MongoDB locked to database "${this.connection.db?.databaseName}" (shared cluster, isolated from WMS/FMS).`,
    );
  }
}