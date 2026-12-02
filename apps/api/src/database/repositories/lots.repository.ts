import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Lot } from '../../data/seed.js';

@Injectable()
export class LotsRepository {
  constructor(@InjectModel('PmsLot') private readonly model: Model<Lot>) {}

  findAll(propertyId?: string) {
    if (propertyId) {
      return this.model.find({ propertyId }).lean<Lot[]>();
    }
    return this.model.find().lean<Lot[]>();
  }

  findById(id: string) {
    return this.model.findOne({ id }).lean<Lot | null>();
  }
}