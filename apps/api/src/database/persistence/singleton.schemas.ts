import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema } from 'mongoose';
import type { DemoUser } from '../../data/seed.js';
import type { RuntimeState } from '../../data/runtime-state.types.js';
import {
  OPS_META_COLLECTION,
  STAFF_USER_COLLECTION,
} from './entity-definitions.js';

export const SINGLETON_KEY = 'primary';

@Schema({ collection: STAFF_USER_COLLECTION, versionKey: false })
export class StaffUserSingleton {
  @Prop({ required: true, unique: true, default: SINGLETON_KEY, index: true })
  key!: string;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  user!: DemoUser;
}

@Schema({ collection: OPS_META_COLLECTION, versionKey: false })
export class OpsMetaSingleton {
  @Prop({ required: true, unique: true, default: SINGLETON_KEY, index: true })
  key!: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  value!: NonNullable<RuntimeState['opsMeta']>;
}

export const StaffUserSingletonSchema =
  SchemaFactory.createForClass(StaffUserSingleton);
export const OpsMetaSingletonSchema =
  SchemaFactory.createForClass(OpsMetaSingleton);