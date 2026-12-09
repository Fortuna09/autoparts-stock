import { ValidationError } from './errors.js';

/**
 * Regras de imagem enviadas por usuários (foto de vendedor, de cliente, de produto).
 * Ficam no shared kernel porque três módulos precisam exatamente da mesma validação.
 */
export const IMAGE_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ImageContentType = (typeof IMAGE_CONTENT_TYPES)[number];

export interface StoredImage {
  contentType: ImageContentType;
  data: Buffer;
  updatedAt: Date;
}

/**
 * "Assinatura" dos primeiros bytes de cada formato. Não confiamos só no Content-Type enviado:
 * um arquivo qualquer (ex.: SVG com script) renomeado para .png é recusado aqui.
 * SVG fica de fora de propósito: é XML e pode carregar JavaScript.
 */
const SIGNATURES: Record<ImageContentType, (data: Buffer) => boolean> = {
  'image/png': (d) => d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (d) => d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff,
  'image/webp': (d) => d.subarray(0, 4).toString('ascii') === 'RIFF' && d.subarray(8, 12).toString('ascii') === 'WEBP',
};

export function createImage(contentType: string, data: Buffer, maxBytes: number): StoredImage {
  const type = contentType.split(';')[0]!.trim().toLowerCase();
  if (!(IMAGE_CONTENT_TYPES as readonly string[]).includes(type)) {
    throw new ValidationError('Envie a imagem em PNG, JPEG ou WEBP.');
  }
  if (data.length === 0) {
    throw new ValidationError('Nenhuma imagem foi enviada.');
  }
  if (data.length > maxBytes) {
    throw new ValidationError(`A imagem deve ter no máximo ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }
  const imageType = type as ImageContentType;
  if (!SIGNATURES[imageType](data)) {
    throw new ValidationError('O arquivo enviado não é uma imagem válida.');
  }
  return { contentType: imageType, data, updatedAt: new Date() };
}
