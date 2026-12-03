import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Customer PDFs, Carl imports, COI uploads — see UPLOADS_DIR in apps/api/.env */
export function uploadsRoot(): string {
  const configured = process.env.UPLOADS_DIR?.trim();
  const dir = configured ? resolve(configured) : join(process.cwd(), 'uploads');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}