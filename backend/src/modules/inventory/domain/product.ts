import { randomUUID } from 'node:crypto';
import { BusinessRuleError, ValidationError } from '../../../shared/domain/errors.js';

export interface ProductProps {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  priceCents: number;
  costCents: number;
  stockQuantity: number;
  minStock: number;
  active: boolean;
  /** Data da imagem atual (null = sem imagem); também é a "versão" usada na URL da imagem. */
  imageUpdatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductProps {
  sku: string;
  name: string;
  description?: string | null;
  category: string;
  brand?: string | null;
  priceCents: number;
  costCents: number;
  minStock: number;
  initialStock?: number;
}

export type UpdateProductProps = Partial<
  Pick<ProductProps, 'name' | 'description' | 'category' | 'brand' | 'priceCents' | 'costCents' | 'minStock' | 'active'>
>;

const SKU_REGEX = /^[A-Z0-9][A-Z0-9-]{2,39}$/;

export class InsufficientStockError extends BusinessRuleError {
  constructor(productName: string, available: number, requested: number) {
    super(`Estoque insuficiente para "${productName}": disponível ${available}, solicitado ${requested}.`, {
      available,
      requested,
    });
  }
}

function assertNonNegativeInteger(value: number, field: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new ValidationError(`${field} deve ser um número inteiro maior ou igual a zero.`);
  }
  return value;
}

function assertPositiveQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ValidationError('A quantidade deve ser um número inteiro maior que zero.');
  }
}

function requiredText(value: string, field: string, max: number): string {
  const text = value.trim();
  if (text.length === 0 || text.length > max) {
    throw new ValidationError(`${field} é obrigatório(a) e deve ter até ${max} caracteres.`);
  }
  return text;
}

function optionalText(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}

export function normalizeSku(sku: string): string {
  const normalized = sku.trim().toUpperCase();
  if (!SKU_REGEX.test(normalized)) {
    throw new ValidationError('SKU deve ter de 3 a 40 caracteres: letras, números e hífen.');
  }
  return normalized;
}

export class Product {
  private constructor(private props: ProductProps) {}

  static create(input: CreateProductProps): Product {
    const now = new Date();
    return new Product({
      id: randomUUID(),
      sku: normalizeSku(input.sku),
      name: requiredText(input.name, 'Nome', 160),
      description: optionalText(input.description),
      category: requiredText(input.category, 'Categoria', 80),
      brand: optionalText(input.brand),
      priceCents: assertNonNegativeInteger(input.priceCents, 'Preço'),
      costCents: assertNonNegativeInteger(input.costCents, 'Custo'),
      stockQuantity: assertNonNegativeInteger(input.initialStock ?? 0, 'Estoque inicial'),
      minStock: assertNonNegativeInteger(input.minStock, 'Estoque mínimo'),
      active: true,
      imageUpdatedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: ProductProps): Product {
    return new Product({ ...props });
  }

  get id() { return this.props.id; }
  get sku() { return this.props.sku; }
  get name() { return this.props.name; }
  get description() { return this.props.description; }
  get category() { return this.props.category; }
  get brand() { return this.props.brand; }
  get priceCents() { return this.props.priceCents; }
  get costCents() { return this.props.costCents; }
  get stockQuantity() { return this.props.stockQuantity; }
  get minStock() { return this.props.minStock; }
  get active() { return this.props.active; }
  get imageUpdatedAt() { return this.props.imageUpdatedAt; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }

  get isLowStock(): boolean {
    return this.props.stockQuantity <= this.props.minStock;
  }

  /** Atualiza dados cadastrais. Estoque NÃO entra aqui: só muda via movimentação. */
  update(changes: UpdateProductProps): void {
    if (changes.name !== undefined) this.props.name = requiredText(changes.name, 'Nome', 160);
    if (changes.description !== undefined) this.props.description = optionalText(changes.description);
    if (changes.category !== undefined) this.props.category = requiredText(changes.category, 'Categoria', 80);
    if (changes.brand !== undefined) this.props.brand = optionalText(changes.brand);
    if (changes.priceCents !== undefined) this.props.priceCents = assertNonNegativeInteger(changes.priceCents, 'Preço');
    if (changes.costCents !== undefined) this.props.costCents = assertNonNegativeInteger(changes.costCents, 'Custo');
    if (changes.minStock !== undefined) this.props.minStock = assertNonNegativeInteger(changes.minStock, 'Estoque mínimo');
    if (changes.active !== undefined) this.props.active = changes.active;
    this.touch();
  }

  increaseStock(quantity: number): void {
    assertPositiveQuantity(quantity);
    this.props.stockQuantity += quantity;
    this.touch();
  }

  decreaseStock(quantity: number): void {
    assertPositiveQuantity(quantity);
    if (quantity > this.props.stockQuantity) {
      throw new InsufficientStockError(this.props.name, this.props.stockQuantity, quantity);
    }
    this.props.stockQuantity -= quantity;
    this.touch();
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }
}
