import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

export const APP_RUNTIME_KEY = 'primary';

@Schema({ collection: 'app_runtime', timestamps: true, minimize: false })
export class AppRuntimeDocument {
  @Prop({ required: true, unique: true, default: APP_RUNTIME_KEY, index: true })
  key!: string;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  state!: Record<string, unknown>;
}

export type AppRuntimeMongo = HydratedDocument<AppRuntimeDocument>;
export const AppRuntimeSchema = SchemaFactory.createForClass(AppRuntimeDocument);