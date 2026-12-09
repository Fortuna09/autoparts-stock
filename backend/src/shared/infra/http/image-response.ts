import express, { type Response } from 'express';
import { IMAGE_CONTENT_TYPES, type StoredImage } from '../../domain/image.js';

/** Corpo binário puro (sem multipart) para uploads de imagem, até `limit` bytes. */
export function rawImageBody(limit: number) {
  return express.raw({ type: [...IMAGE_CONTENT_TYPES], limit });
}

/** Lê o corpo de um upload feito com `rawImageBody` (vazio se o Content-Type não era de imagem). */
export function uploadedBytes(body: unknown): Buffer {
  return Buffer.isBuffer(body) ? body : Buffer.alloc(0);
}

/**
 * Responde com a imagem. A URL usada pelo front leva `?v=<versão>`, então o navegador pode
 * guardar em cache: quando a imagem muda, a URL muda junto.
 */
export function sendImage(res: Response, image: StoredImage): void {
  res
    .set('Content-Type', image.contentType)
    .set('Cache-Control', 'private, max-age=86400')
    .set('X-Content-Type-Options', 'nosniff')
    .send(image.data);
}
