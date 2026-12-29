import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { DataStoreService } from '../data/data-store.service.js';
import { SaveYardDto } from './dto/save-yard.dto.js';
import { normalizeYardNames } from '../data/property-display.js';
import { isDrawableYardId } from './drawable-yard.js';
import { archiveDuplicateElwoodYards, ensureElwood925Layout } from './elwood-layout.js';
import { ensurePaddockLayouts, isPaddockEditor, paintPaddockYard } from './paddock-layout.js';
import {
  archiveSpace,
  archiveYard,
  restoreSpace,
  restoreYard,
  writeYard,
} from './yard-store.js';

@Controller('yards')
export class YardsController {
  constructor(private readonly store: DataStoreService) {}

  @Get()
  list(@Query('archived') archived?: string) {
    ensurePaddockLayouts({
      yards: this.store.yards,
      lots: this.store.lots,
      customers: this.store.customers,
    });
    ensureElwood925Layout({
      yards: this.store.yards,
      lots: this.store.lots,
      customers: this.store.customers,
    });
    archiveDuplicateElwoodYards({
      yards: this.store.yards,
      lots: this.store.lots,
      customers: this.store.customers,
    });
    let yards = this.store.yards;
    if (archived === 'only') {
      yards = yards.filter((yard) => yard.archived);
    } else if (archived !== 'include') {
      yards = yards.filter((yard) => !yard.archived);
    }
    return yards.map((yard) =>
      paintPaddockYard(yard, this.store.lots, this.store.customers),
    );
  }

  @Put(':id')
  save(@Param('id') id: string, @Body() dto: SaveYardDto) {
    if (!isDrawableYardId(id)) throw new BadRequestException('Yard id is not valid');
    writeYard(
      this.store,
      normalizeYardNames({ ...dto, id, spaces: dto.spaces ?? [] }),
    );
    return this.store.yards.find((yard) => yard.id === id);
  }

  @Post(':id/archive')
  archive(@Param('id') id: string) {
    if (!id.startsWith('yard-')) throw new BadRequestException('Yard id is not valid');
    archiveYard(this.store, id);
    return { ok: true, archived: true };
  }

  @Post(':id/restore')
  restore(@Param('id') id: string) {
    if (!id.startsWith('yard-')) throw new BadRequestException('Yard id is not valid');
    restoreYard(this.store, id);
    return { ok: true, archived: false };
  }

  @Post(':yardId/spaces/:spaceId/archive')
  archiveSpace(@Param('yardId') yardId: string, @Param('spaceId') spaceId: string) {
    if (!isDrawableYardId(yardId)) throw new BadRequestException('Yard id is not valid');
    archiveSpace(this.store, yardId, spaceId);
    return { ok: true, archived: true };
  }

  @Post(':yardId/spaces/:spaceId/restore')
  restoreYardSpace(
    @Param('yardId') yardId: string,
    @Param('spaceId') spaceId: string,
  ) {
    if (!isDrawableYardId(yardId)) throw new BadRequestException('Yard id is not valid');
    restoreSpace(this.store, yardId, spaceId);
    return { ok: true, archived: false };
  }
}
