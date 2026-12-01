import { Module } from '@nestjs/common';
import { DataModule } from '../data/data.module.js';
import { QuickBooksController } from './quickbooks.controller.js';
import { QuickBooksService } from './quickbooks.service.js';

@Module({
  imports: [DataModule],
  controllers: [QuickBooksController],
  providers: [QuickBooksService],
})
export class QuickBooksModule {}