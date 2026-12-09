import { createImage, IMAGE_CONTENT_TYPES, type StoredImage } from '../../../shared/domain/image.js';

export const AVATAR_MAX_BYTES = 1024 * 1024; // 1 MB
export const AVATAR_CONTENT_TYPES = IMAGE_CONTENT_TYPES;
export type Avatar = StoredImage;

/** Foto do vendedor: mesmas regras de imagem do sistema, limitada a 1 MB. */
export function createAvatar(contentType: string, data: Buffer): Avatar {
  return createImage(contentType, data, AVATAR_MAX_BYTES);
}
