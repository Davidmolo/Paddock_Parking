import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator.js';
import { PatchLotDto } from './dto/patch-lot.dto.js';
import { LotsService } from './lots.service.js';

@Controller('lots')
export class LotsController {
  constructor(private readonly lotsService: LotsService) {}

  @Public()
  @Get()
  findAll(@Query('propertyId') propertyId?: string) {
    return this.lotsService.findAll(propertyId);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.lotsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: PatchLotDto) {
    return this.lotsService.update(id, dto);
  }
}
