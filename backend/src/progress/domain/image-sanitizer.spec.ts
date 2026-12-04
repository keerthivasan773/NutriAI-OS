import {
  sanitizeAndStripProgressImage,
  signPhotoReadToken,
  verifyPhotoReadToken,
} from './image-sanitizer';

function makeMinimalJpegWithExif(secretGpsPayload: string): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  // APP1 EXIF segment (0xFF 0xE1 + 2-byte big endian length including the 2 length bytes)
  const exifData = Buffer.from(`Exif\0\0${secretGpsPayload}`, 'ascii');
  const app1Len = Buffer.alloc(2);
  app1Len.writeUInt16BE(exifData.length + 2);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Len, exifData]);

  // Minimal SOF0 frame segment
  const sof0Payload = Buffer.from([0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00]);
  const sof0Len = Buffer.alloc(2);
  sof0Len.writeUInt16BE(sof0Payload.length + 2);
  const sof0 = Buffer.concat([Buffer.from([0xff, 0xc0]), sof0Len, sof0Payload]);

  // Minimal SOS scan + EOI
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xaa, 0xff, 0xd9]);

  return Buffer.concat([soi, app1, sof0, sos]);
}

describe('ImageSanitizer & Signed URL Security Engine', () => {
  it('strips APP1 EXIF/GPS metadata cleanly from JPEG uploads', () => {
    const rawJpeg = makeMinimalJpegWithExif('LAT=12.9716_LON=77.5946');
    expect(rawJpeg.includes(Buffer.from('LAT=12.9716'))).toBe(true);

    const sanitized = sanitizeAndStripProgressImage(rawJpeg, 'image/jpeg');
    expect(sanitized.mimeType).toBe('image/jpeg');
    expect(sanitized.exifStripped).toBe(true);
    expect(sanitized.strippedBytesCount).toBeGreaterThan(10);
    expect(sanitized.cleanBuffer.includes(Buffer.from('LAT=12.9716'))).toBe(false);
    expect(sanitized.cleanBuffer.includes(Buffer.from('Exif'))).toBe(false);
  });

  it('rejects SVG/HTML payloads even when declaring image/jpeg MIME type', () => {
    const fakeSvg = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
    expect(() => sanitizeAndStripProgressImage(fakeSvg, 'image/jpeg')).toThrow(
      /Unsupported image signature/,
    );
  });

  it('verifies short-lived HMAC signed URL tokens with owner binding and expiry', () => {
    const secret = 'test-signing-secret-32-chars-minimum';
    const token = signPhotoReadToken({
      photoId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-a',
      storageKey: 'progress/user-a/p1.jpg',
      secret,
      ttlSeconds: 180,
      nowSeconds: 1000,
    });

    const validCheck = verifyPhotoReadToken({
      photoId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-a',
      storageKey: 'progress/user-a/p1.jpg',
      expires: token.expires,
      sig: token.sig,
      secret,
      nowSeconds: 1050,
    });
    expect(validCheck.valid).toBe(true);

    const expiredCheck = verifyPhotoReadToken({
      photoId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-a',
      storageKey: 'progress/user-a/p1.jpg',
      expires: token.expires,
      sig: token.sig,
      secret,
      nowSeconds: 1500,
    });
    expect(expiredCheck).toEqual({ valid: false, reason: 'EXPIRED' });

    const crossUserCheck = verifyPhotoReadToken({
      photoId: '11111111-1111-4111-8111-111111111111',
      userId: 'user-b',
      storageKey: 'progress/user-a/p1.jpg',
      expires: token.expires,
      sig: token.sig,
      secret,
      nowSeconds: 1050,
    });
    expect(crossUserCheck).toEqual({ valid: false, reason: 'BAD_SIGNATURE' });
  });
});
