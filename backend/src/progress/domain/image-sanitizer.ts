import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export type VerifiedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export const MAX_PROGRESS_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB strict ceiling
export const SIGNED_URL_MAX_TTL_SECONDS = 300;
export const SIGNED_URL_DEFAULT_TTL_SECONDS = 180;

export interface SanitizedImageResult {
  cleanBuffer: Buffer;
  mimeType: VerifiedImageMime;
  extension: 'jpg' | 'png' | 'webp';
  sha256: string;
  exifStripped: true;
  strippedBytesCount: number;
}

export function detectVerifiedImageMime(buffer: Buffer): {
  mimeType: VerifiedImageMime;
  extension: 'jpg' | 'png' | 'webp';
} | null {
  if (buffer.byteLength < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  // WebP: RIFF .... WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }

  return null;
}

function stripJpegMetadata(buffer: Buffer): Buffer {
  // Verify SOI FF D8
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    throw new Error('Invalid JPEG header');
  }

  const chunks: Buffer[] = [buffer.subarray(0, 2)];
  let pos = 2;
  let sawStartOfFrame = false;
  let sawStartOfScan = false;

  while (pos < buffer.length) {
    if (buffer[pos] !== 0xff) {
      throw new Error('Malformed JPEG marker alignment');
    }

    // Skip padding 0xFF bytes
    while (pos < buffer.length && buffer[pos] === 0xff) {
      pos += 1;
    }
    if (pos >= buffer.length) break;

    const marker = buffer[pos];
    pos += 1;

    // EOI FF D9
    if (marker === 0xd9) {
      chunks.push(Buffer.from([0xff, 0xd9]));
      break;
    }

    // Standalone markers (TEM 0x01 or RST0..RST7 0xD0..0xD7)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(Buffer.from([0xff, marker]));
      continue;
    }

    if (pos + 2 > buffer.length) {
      throw new Error('Truncated JPEG segment length');
    }
    const segLength = buffer.readUInt16BE(pos);
    if (segLength < 2 || pos + segLength > buffer.length) {
      throw new Error('Invalid JPEG segment length');
    }

    // Track SOF markers
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      sawStartOfFrame = true;
    }

    // SOS (0xDA): keep header + remainder of entropy scan until end
    if (marker === 0xda) {
      sawStartOfScan = true;
      chunks.push(Buffer.from([0xff, 0xda]));
      chunks.push(buffer.subarray(pos));
      break;
    }

    // Strip APP1..APP15 (0xE1..0xEF — EXIF, GPS, XMP, IPTC, ICC) and COM (0xFE)
    const shouldStrip =
      (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;

    if (!shouldStrip) {
      chunks.push(Buffer.from([0xff, marker]));
      chunks.push(buffer.subarray(pos, pos + segLength));
    }

    pos += segLength;
  }

  if (!sawStartOfFrame || !sawStartOfScan) {
    throw new Error('Invalid JPEG image lacking frame or scan data');
  }

  return Buffer.concat(chunks);
}

function stripPngMetadata(buffer: Buffer): Buffer {
  const sig = buffer.subarray(0, 8);
  const chunks: Buffer[] = [sig];
  let pos = 8;
  let sawIhdr = false;
  let sawIend = false;

  const stripChunkTypes = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

  while (pos + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.subarray(pos + 4, pos + 8).toString('ascii');
    const totalChunkSize = 12 + length;

    if (pos + totalChunkSize > buffer.length) {
      throw new Error('Truncated PNG chunk');
    }

    if (type === 'IHDR') sawIhdr = true;
    if (type === 'IEND') sawIend = true;

    if (!stripChunkTypes.has(type)) {
      chunks.push(buffer.subarray(pos, pos + totalChunkSize));
    }

    pos += totalChunkSize;
    if (type === 'IEND') break;
  }

  if (!sawIhdr || !sawIend) {
    throw new Error('Invalid PNG structure missing IHDR or IEND');
  }

  return Buffer.concat(chunks);
}

function stripWebpMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 12) {
    throw new Error('Truncated WebP file');
  }

  const subchunks: Buffer[] = [];
  let pos = 12;
  let sawImagePayload = false;

  while (pos + 8 <= buffer.length) {
    const fourcc = buffer.subarray(pos, pos + 4).toString('ascii');
    const payloadSize = buffer.readUInt32LE(pos + 4);
    const paddedSize = payloadSize + (payloadSize % 2);
    const totalChunkBytes = 8 + paddedSize;

    if (pos + 8 + payloadSize > buffer.length) {
      throw new Error('Truncated WebP RIFF chunk');
    }

    const sliceEnd = Math.min(buffer.length, pos + totalChunkBytes);
    const chunkSlice = Buffer.from(buffer.subarray(pos, sliceEnd));

    if (fourcc === 'VP8 ' || fourcc === 'VP8L') {
      sawImagePayload = true;
    }

    if (fourcc === 'EXIF' || fourcc === 'XMP ') {
      pos += totalChunkBytes;
      continue;
    }

    if (fourcc === 'VP8X' && payloadSize >= 4) {
      // Clear XMP (0x04) and EXIF (0x08) capability bits in VP8X flags
      chunkSlice[8] = chunkSlice[8] & ~0x0c;
    }

    subchunks.push(chunkSlice);
    pos += totalChunkBytes;
  }

  if (!sawImagePayload && subchunks.length === 0) {
    throw new Error('Invalid WebP image lacking bitstream');
  }

  const body = Buffer.concat(subchunks);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(4 + body.length, 4);
  header.write('WEBP', 8, 'ascii');
  return Buffer.concat([header, body]);
}

export function sanitizeAndStripProgressImage(
  inputBuffer: Buffer,
  declaredMimeType?: string,
): SanitizedImageResult {
  if (!inputBuffer || inputBuffer.byteLength === 0) {
    throw new Error('Empty image buffer');
  }
  if (inputBuffer.byteLength > MAX_PROGRESS_PHOTO_BYTES) {
    throw new Error('Image exceeds 5 MB limit');
  }

  const detected = detectVerifiedImageMime(inputBuffer);
  if (!detected) {
    throw new Error(
      'Unsupported image signature; only JPEG, PNG, and WebP images are permitted',
    );
  }

  if (declaredMimeType) {
    const normalizedDeclared = declaredMimeType.toLowerCase().trim();
    const aliasOk =
      normalizedDeclared === detected.mimeType ||
      (detected.mimeType === 'image/jpeg' &&
        normalizedDeclared === 'image/jpg');
    if (!aliasOk) {
      throw new Error(
        `MIME type ${declaredMimeType} does not match detected magic bytes ${detected.mimeType}`,
      );
    }
  }

  let cleanBuffer: Buffer;
  if (detected.mimeType === 'image/jpeg') {
    cleanBuffer = stripJpegMetadata(inputBuffer);
  } else if (detected.mimeType === 'image/png') {
    cleanBuffer = stripPngMetadata(inputBuffer);
  } else {
    cleanBuffer = stripWebpMetadata(inputBuffer);
  }

  const verifiedAfterStrip = detectVerifiedImageMime(cleanBuffer);
  if (!verifiedAfterStrip || verifiedAfterStrip.mimeType !== detected.mimeType) {
    throw new Error('Sanitized buffer failed post-strip signature check');
  }

  const sha256 = createHash('sha256').update(cleanBuffer).digest('hex');

  return {
    cleanBuffer,
    mimeType: detected.mimeType,
    extension: detected.extension,
    sha256,
    exifStripped: true,
    strippedBytesCount: Math.max(0, inputBuffer.byteLength - cleanBuffer.byteLength),
  };
}

export function signPhotoReadToken(params: {
  photoId: string;
  userId: string;
  storageKey: string;
  secret: string;
  ttlSeconds?: number;
  nowSeconds?: number;
}): { expires: number; sig: string; signedUrl: string } {
  const ttl = Math.max(
    1,
    Math.min(
      SIGNED_URL_MAX_TTL_SECONDS,
      params.ttlSeconds ?? SIGNED_URL_DEFAULT_TTL_SECONDS,
    ),
  );
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const expires = now + ttl;
  const payload = `${params.photoId}:${params.userId}:${params.storageKey}:${expires}`;
  const sig = createHmac('sha256', params.secret).update(payload).digest('hex');
  return {
    expires,
    sig,
    signedUrl: `/api/v1/progress/photos/${params.photoId}/file?expires=${expires}&sig=${sig}`,
  };
}

export function verifyPhotoReadToken(params: {
  photoId: string;
  userId: string;
  storageKey: string;
  expires: number;
  sig: string;
  secret: string;
  nowSeconds?: number;
}): { valid: boolean; reason?: 'EXPIRED' | 'INVALID_TTL' | 'BAD_SIGNATURE' } {
  if (!Number.isInteger(params.expires) || params.expires <= 0) {
    return { valid: false, reason: 'EXPIRED' };
  }
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (now > params.expires) {
    return { valid: false, reason: 'EXPIRED' };
  }
  if (params.expires - now > SIGNED_URL_MAX_TTL_SECONDS) {
    return { valid: false, reason: 'INVALID_TTL' };
  }
  if (!/^[a-f0-9]{64}$/i.test(params.sig)) {
    return { valid: false, reason: 'BAD_SIGNATURE' };
  }

  const payload = `${params.photoId}:${params.userId}:${params.storageKey}:${params.expires}`;
  const expectedHex = createHmac('sha256', params.secret)
    .update(payload)
    .digest('hex');

  const providedBuf = Buffer.from(params.sig.toLowerCase(), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (providedBuf.length !== expectedBuf.length) {
    return { valid: false, reason: 'BAD_SIGNATURE' };
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false, reason: 'BAD_SIGNATURE' };
  }

  return { valid: true };
}
