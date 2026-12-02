import { Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataModule } from '../data/data.module.js';
import { DataStoreService } from '../data/data-store.service.js';
import { QuickBooksController } from './quickbooks.controller.js';
import { QuickBooksService } from './quickbooks.service.js';
import {
  startQuickBooksInvoiceSyncCron,
  stopQuickBooksInvoiceSyncCron,
} from './quickbooks-sync-cron.js';

@Module({
  imports: [DataModule],
  controllers: [QuickBooksController],
  providers: [QuickBooksService],
  exports: [QuickBooksService],
})
export class QuickBooksModule implements OnModuleInit, OnModuleDestroy {
  constructor(
    private readonly quickbooks: QuickBooksService,
    private readonly store: DataStoreService,
  ) {}

  onModuleInit() {
    this.store.dedupeQuickBooksConnections();
    startQuickBooksInvoiceSyncCron(this.quickbooks, this.store);
  }

  onModuleDestroy() {
    stopQuickBooksInvoiceSyncCron();
  }
}