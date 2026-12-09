import { ValidationError } from '../../../shared/domain/errors.js';

export const AVATAR_MAX_BYTES = 1024 * 1024; // 1 MB
export const AVATAR_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type AvatarContentType = (typeof AVATAR_CONTENT_TYPES)[number];

export interface Avatar {
  contentType: AvatarContentType;
  data: Buffer;
  updatedAt: Date;
}

/**
 * "Assinatura" dos primeiros bytes de cada formato. Não confiamos só no Content-Type enviado:
 * um arquivo qualquer renomeado para .png seria recusado aqui.
 */
const SIGNATURES: Record<AvatarContentType, (data: Buffer) => boolean> = {
  'image/png': (d) => d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (d) => d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff,
  'image/webp': (d) => d.subarray(0, 4).toString('ascii') === 'RIFF' && d.subarray(8, 12).toString('ascii') === 'WEBP',
};

export function createAvatar(contentType: string, data: Buffer): Avatar {
  const type = contentType.split(';')[0]!.trim().toLowerCase();
  if (!(AVATAR_CONTENT_TYPES as readonly string[]).includes(type)) {
    throw new ValidationError('Envie a foto em PNG, JPEG ou WEBP.');
  }
  if (data.length === 0) {
    throw new ValidationError('Nenhuma imagem foi enviada.');
  }
  if (data.length > AVATAR_MAX_BYTES) {
    throw new ValidationError('A foto deve ter no máximo 1 MB.');
  }
  const avatarType = type as AvatarContentType;
  if (!SIGNATURES[avatarType](data)) {
    throw new ValidationError('O arquivo enviado não é uma imagem válida.');
  }
  return { contentType: avatarType, data, updatedAt: new Date() };
}
