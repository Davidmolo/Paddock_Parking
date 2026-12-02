import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator.js';
import { QuickBooksService } from './quickbooks.service.js';

@Controller('quickbooks')
export class QuickBooksController {
  constructor(private readonly quickbooks: QuickBooksService) {}

  @Get('status')
  status() {
    return this.quickbooks.status();
  }

  @Post('connect')
  connectStart(@Body() body?: { propertyId?: string }) {
    return this.quickbooks.connectStart(body?.propertyId);
  }

  @Public()
  @Get('callback')
  async callback(
    @Query() query: Record<string, string | undefined>,
    @Res() res: Response,
  ) {
    await this.quickbooks.connectCallback(query, res);
  }

  @Post('dev-connect')
  devConnect() {
    return this.quickbooks.devConnect();
  }

  @Post('sync')
  sync(@Body() body?: { propertyId?: string }) {
    return this.quickbooks.syncInvoices(body?.propertyId);
  }

  @Post('disconnect')
  disconnect(@Body() body: { realmId: string }) {
    return this.quickbooks.disconnect(body.realmId);
  }

  @Post('push-pending')
  pushPending(@Body() body?: { propertyId?: string }) {
    return this.quickbooks.pushPending(body?.propertyId);
  }

  @Post('push-invoice/:id')
  pushInvoice(@Param('id') id: string) {
    return this.quickbooks.pushInvoice(id);
  }
}