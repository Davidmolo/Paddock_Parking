import { Module } from '@nestjs/common';
import { SearchController } from './search.controller.js';
import { GlobalSearchService } from './global-search.service.js';

@Module({
  controllers: [SearchController],
  providers: [GlobalSearchService],
})
export class SearchModule {}