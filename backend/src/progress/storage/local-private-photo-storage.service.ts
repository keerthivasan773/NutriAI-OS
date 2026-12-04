import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

export interface ProgressPhotoStoragePort {
  putObject(key: string, data: Buffer): Promise<void>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
}

@Injectable()
export class LocalPrivatePhotoStorageService implements ProgressPhotoStoragePort {
  private readonly rootDir: string;

  constructor() {
    this.rootDir = path.resolve(
      process.env.PRIVATE_UPLOAD_DIR?.trim() ||
        path.join(process.cwd(), '.private_uploads'),
    );
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = storageKey.replace(/^\/+/, '');
    const resolved = path.resolve(this.rootDir, cleanKey);
    const rootWithSep = this.rootDir.endsWith(path.sep)
      ? this.rootDir
      : `${this.rootDir}${path.sep}`;

    if (!resolved.startsWith(rootWithSep)) {
      throw new InternalServerErrorException('Invalid storage key path');
    }
    return resolved;
  }

  async putObject(storageKey: string, data: Buffer): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    const tmpPath = `${fullPath}.tmp-${Date.now()}`;
    await fs.writeFile(tmpPath, data, { mode: 0o600 });
    await fs.rename(tmpPath, fullPath);
  }

  async getObject(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(fullPath);
    } catch {
      throw new NotFoundException('Progress photo file not found');
    }
  }

  async deleteObject(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(fullPath);
    } catch (err: any) {
      if (err?.code !== 'ENOENT') {
        throw err;
      }
    }
  }
}
