import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import type {
  Invoice,
  InvoiceCollectionMethod,
} from '../data/seed.js';
import { PatchInvoiceDto } from './patch-invoice.dto.js';
import { InvoicesService } from './invoices.service.js';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  findAll(
    @Query('propertyId') propertyId?: string,
    @Query('status') status?: Invoice['status'],
    @Query('collectionMethod') collectionMethod?: InvoiceCollectionMethod,
  ) {
    return this.invoicesService.findAll(
      propertyId,
      status,
      collectionMethod,
    );
  }

  @Patch(':id')
  patch(@Param('id') id: string, @Body() body: PatchInvoiceDto) {
    return this.invoicesService.patch(id, body);
  }
}
