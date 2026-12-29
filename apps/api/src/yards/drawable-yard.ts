import { isElwood925Yard } from './elwood-layout.js';
import { isPaddockEditor } from './paddock-layout.js';

export function isDrawableYardId(id: string) {
  return id.startsWith('yard-') || isPaddockEditor(id) || isElwood925Yard(id);
}