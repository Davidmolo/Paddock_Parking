import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Invoice } from '../../data/seed.js';

@Injectable()
export class InvoicesRepository {
  constructor(
    @InjectModel('PmsInvoice') private readonly model: Model<Invoice>,
  ) {}

  findAll() {
    return this.model.find().lean<Invoice[]>();
  }

  findById(id: string) {
    return this.model.findOne({ id }).lean<Invoice | null>();
  }

  findByPropertyId(propertyId: string) {
    return this.model.find({ propertyId }).lean<Invoice[]>();
  }

  findByCustomerId(customerId: string) {
    return this.model.find({ customerId }).lean<Invoice[]>();
  }
}