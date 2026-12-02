import { existsSync, readFileSync } from 'node:fs';
import { Injectable, Optional } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { DEMO_USER } from '../../data/seed.js';
import type { RuntimeState } from '../../data/runtime-state.types.js';
import {
  carlCustomersInExport,
  mergePersistedRuntime,
  runtimeStateFilePath,
} from '../../data/runtime-state-load.js';
import { assertPmsDatabaseOnly } from '../db-uri.js';
import {
  APP_RUNTIME_KEY,
  AppRuntimeDocument,
} from '../schemas/app-runtime.schema.js';
import {
  LIST_ENTITY_SPECS,
  type ListEntityStateKey,
} from './entity-definitions.js';
import type { RuntimePersistence } from './persistence.types.js';
import {
  OpsMetaSingleton,
  SINGLETON_KEY,
  StaffUserSingleton,
} from './singleton.schemas.js';
import { syncIdentifiedRows } from './sync-identified-rows.js';

@Injectable()
export class NoopEntityPersistence implements RuntimePersistence {
  readonly enabled = false;
  readonly mode = 'file' as const;

  async load(): Promise<RuntimeState | null> {
    return null;
  }

  async save(): Promise<void> {}
}

@Injectable()
export class EntityPersistenceService implements RuntimePersistence {
  readonly enabled: boolean;
  readonly mode = 'mongo_entities' as const;

  private readonly listModels = new Map<
    ListEntityStateKey,
    Model<{ id: string } & Record<string, unknown>>
  >();

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Optional()
    @InjectModel(StaffUserSingleton.name)
    private readonly staffUser?: Model<StaffUserSingleton>,
    @Optional()
    @InjectModel(OpsMetaSingleton.name)
    private readonly opsMeta?: Model<OpsMetaSingleton>,
    @Optional()
    @InjectModel(AppRuntimeDocument.name)
    private readonly legacyRuntime?: Model<AppRuntimeDocument>,
  ) {
    for (const spec of LIST_ENTITY_SPECS) {
      if (this.connection.models[spec.modelName]) {
        this.listModels.set(
          spec.stateKey,
          this.connection.models[spec.modelName] as Model<
            { id: string } & Record<string, unknown>
          >,
        );
      }
    }
    this.enabled = Boolean(
      this.staffUser &&
        this.opsMeta &&
        this.listModels.size === LIST_ENTITY_SPECS.length,
    );
  }

  async load(): Promise<RuntimeState | null> {
    if (!this.enabled) return null;

    if (await this.entitiesPopulated()) {
      const fromCollections = await this.loadFromCollections();
      if (!carlCustomersInExport(fromCollections.customers)) {
        const restored = await this.restoreCarlFromRuntimeFile();
        if (restored) return restored;
      }
      return fromCollections;
    }

    const fromFile = await this.restoreCarlFromRuntimeFile();
    if (fromFile) return fromFile;

    const legacy = await this.loadLegacyBlob();
    if (!legacy) return null;

    await this.save(legacy);
    return legacy;
  }

  private async restoreCarlFromRuntimeFile(): Promise<RuntimeState | null> {
    const file = runtimeStateFilePath();
    if (!existsSync(file)) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      return null;
    }
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed as { version?: unknown }).version !== 1
    ) {
      return null;
    }
    if (!carlCustomersInExport((parsed as Partial<RuntimeState>).customers)) {
      return null;
    }
    const state = mergePersistedRuntime(parsed as Partial<RuntimeState>);
    console.warn(
      '[pms] Carl data restored into storage_pms from runtime-state.json',
    );
    await this.save(state);
    return state;
  }

  async save(state: RuntimeState): Promise<void> {
    if (!this.enabled || !this.staffUser || !this.opsMeta) return;
    assertPmsDatabaseOnly(this.connection);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.saveCollections(state, session);
      });
    } finally {
      await session.endSession();
    }
  }

  private async entitiesPopulated(): Promise<boolean> {
    const staff = await this.staffUser!
      .findOne({ key: SINGLETON_KEY })
      .select({ _id: 1 })
      .lean();
    if (staff) return true;

    const customerModel = this.listModels.get('customers');
    if (!customerModel) return false;
    return (await customerModel.estimatedDocumentCount()) > 0;
  }

  private async loadFromCollections(): Promise<RuntimeState> {
    const partial: Partial<RuntimeState> = {
      version: 1,
    };

    for (const spec of LIST_ENTITY_SPECS) {
      const model = this.listModels.get(spec.stateKey);
      if (!model) continue;
      const rows = await model.find().lean();
      const cleaned = rows.map((row) => {
        const { _id, __v, ...rest } = row as Record<string, unknown>;
        void _id;
        void __v;
        return rest;
      });
      (partial as Record<string, unknown>)[spec.stateKey] = cleaned;
    }

    const staffDoc = await this.staffUser!
      .findOne({ key: SINGLETON_KEY })
      .lean<{ user: RuntimeState['user'] }>();
    partial.user = staffDoc?.user ?? structuredClone(DEMO_USER);

    const metaDoc = await this.opsMeta!
      .findOne({ key: SINGLETON_KEY })
      .lean<{ value: RuntimeState['opsMeta'] }>();
    partial.opsMeta = metaDoc?.value ?? {};

    return partial as RuntimeState;
  }

  private async loadLegacyBlob(): Promise<RuntimeState | null> {
    if (!this.legacyRuntime) return null;
    const doc = await this.legacyRuntime
      .findOne({ key: APP_RUNTIME_KEY })
      .lean<{ state: RuntimeState }>();
    if (!doc?.state || typeof doc.state !== 'object') return null;
    if (doc.state.version !== 1) {
      throw new Error('Legacy app_runtime document version is not supported.');
    }
    return doc.state;
  }

  private async saveCollections(state: RuntimeState, session: ClientSession) {
    for (const spec of LIST_ENTITY_SPECS) {
      const model = this.listModels.get(spec.stateKey);
      if (!model) continue;
      const rows = state[spec.stateKey] as ({ id: string } & Record<
        string,
        unknown
      >)[];
      await syncIdentifiedRows(model, rows, session);
    }

    await this.staffUser!.replaceOne(
      { key: SINGLETON_KEY },
      { key: SINGLETON_KEY, user: state.user },
      { upsert: true, session },
    );

    await this.opsMeta!.replaceOne(
      { key: SINGLETON_KEY },
      { key: SINGLETON_KEY, value: state.opsMeta ?? {} },
      { upsert: true, session },
    );
  }
}