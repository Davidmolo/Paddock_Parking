import { Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { QuickBooksService } from './quickbooks.service.js';

@Controller('quickbooks')
export class QuickBooksController {
  constructor(private readonly quickbooks: QuickBooksService) {}

  @Get('status')
  status() {
    return this.quickbooks.status();
  }

  @Post('connect')
  connectStart() {
    return this.quickbooks.connectStart();
  }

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
}