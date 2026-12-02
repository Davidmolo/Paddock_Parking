import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Booking } from '../../data/seed.js';

@Injectable()
export class BookingsRepository {
  constructor(
    @InjectModel('PmsBooking') private readonly model: Model<Booking>,
  ) {}

  findAll(propertyId?: string) {
    if (propertyId) {
      return this.model.find({ propertyId }).lean<Booking[]>();
    }
    return this.model.find().lean<Booking[]>();
  }

  findById(id: string) {
    return this.model.findOne({ id }).lean<Booking | null>();
  }
}