import { Module } from '@nestjs/common';
import { QuickBooksModule } from '../quickbooks/quickbooks.module.js';
import { InvoicesController } from './invoices.controller.js';
import { InvoicesService } from './invoices.service.js';

@Module({
  imports: [QuickBooksModule],
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
