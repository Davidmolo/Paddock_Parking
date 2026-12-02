import type { RuntimeState } from '../../data/runtime-state.types.js';

export interface RuntimePersistence {
  readonly enabled: boolean;
  readonly mode: 'file' | 'mongo_entities';
  load(): Promise<RuntimeState | null>;
  save(state: RuntimeState): Promise<void>;
}