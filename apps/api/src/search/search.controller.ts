import { Controller, Get, Query } from '@nestjs/common';
import { GlobalSearchService } from './global-search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly search: GlobalSearchService) {}

  @Get()
  findAll(@Query('q') q?: string, @Query('propertyId') propertyId?: string) {
    return this.search.search(q, propertyId);
  }
}