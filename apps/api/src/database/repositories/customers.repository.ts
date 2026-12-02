import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Customer } from '../../data/seed.js';

@Injectable()
export class CustomersRepository {
  constructor(
    @InjectModel('PmsCustomer') private readonly model: Model<Customer>,
  ) {}

  findAll() {
    return this.model.find().lean<Customer[]>();
  }

  findById(id: string) {
    return this.model.findOne({ id }).lean<Customer | null>();
  }

  findByPropertyId(propertyId: string) {
    return this.model.find({ propertyId }).lean<Customer[]>();
  }
}