import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateUploadMetadata } from '../../shared/validation';
import { MAX_UPLOAD_BYTES } from '../../shared/types';

export interface StoredFileRecord {
  storedName: string;
  originalName: string;
  fileUrl: string;
  mimeType: string;
  fileSize: number;
  simulated: boolean;
}

export interface StorageAdapter {
  saveFile(params: {
    fileName: string;
    mimeType: string;
    fileSize: number;
    contentBase64?: string;
    simulateOnly?: boolean;
  }): Promise<StoredFileRecord>;
  resolveLocalPath(storedName: string): string | null;
  deleteFile(storedName: string): Promise<void>;
}

export class LocalSimulatedStorageAdapter implements StorageAdapter {
  private readonly baseDir: string;
  private readonly maxBytes: number;

  constructor(baseDir = path.resolve(process.cwd(), 'data', 'uploads')) {
    this.baseDir = path.resolve(baseDir);
    const configured = Number(process.env.MAX_UPLOAD_BYTES || MAX_UPLOAD_BYTES);
    this.maxBytes = Number.isFinite(configured) && configured > 0 ? configured : MAX_UPLOAD_BYTES;
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  async saveFile(params: {
    fileName: string;
    mimeType: string;
    fileSize: number;
    contentBase64?: string;
    simulateOnly?: boolean;
  }): Promise<StoredFileRecord> {
    const check = validateUploadMetadata({
      fileName: params.fileName,
      mimeType: params.mimeType,
      fileSize: params.fileSize,
      maxBytes: this.maxBytes,
    });
    if (!check.ok) {
      throw new Error(check.error);
    }

    const prefix = crypto.randomUUID();
    const storedName = `${prefix}-${check.sanitizedName}`;
    const targetPath = path.resolve(this.baseDir, storedName);
    if (!targetPath.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid file storage path');
    }

    const isSimulated = Boolean(params.simulateOnly || !params.contentBase64);
    if (params.contentBase64 && !params.simulateOnly) {
      const cleanedBase64 = params.contentBase64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleanedBase64, 'base64');
      if (buf.byteLength > this.maxBytes) {
        throw new Error('Decoded file exceeds maximum allowed size');
      }
      fs.writeFileSync(targetPath, buf);
    } else {
      // Write a tiny deterministic placeholder metadata marker so download endpoints work cleanly in dev
      fs.writeFileSync(
        targetPath,
        `Spartan Central Simulated Upload\nOriginal File: ${check.sanitizedName}\nDeclared Size: ${params.fileSize} bytes\nMIME: ${params.mimeType}\n`,
        'utf8',
      );
    }

    return {
      storedName,
      originalName: check.sanitizedName,
      fileUrl: `/api/uploads/${encodeURIComponent(storedName)}`,
      mimeType: params.mimeType,
      fileSize: params.fileSize,
      simulated: isSimulated,
    };
  }

  resolveLocalPath(storedName: string): string | null {
    const safeName = path.basename(storedName);
    const resolved = path.resolve(this.baseDir, safeName);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      return null;
    }
    if (!fs.existsSync(resolved)) {
      return null;
    }
    return resolved;
  }

  async deleteFile(storedName: string): Promise<void> {
    const resolved = this.resolveLocalPath(storedName);
    if (resolved && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  }
}

export const storageAdapter = new LocalSimulatedStorageAdapter();
