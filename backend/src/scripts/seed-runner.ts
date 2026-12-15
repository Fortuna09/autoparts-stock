import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Database } from '../shared/infra/database/database.js';
import { PgImageStore } from '../shared/infra/database/pg-image-store.js';
import { createImage } from '../shared/domain/image.js';
import { PRODUCT_IMAGE_MAX_BYTES } from '../modules/inventory/application/use-cases/product-image.js';
import { PgUnitOfWork } from '../shared/infra/database/pg-unit-of-work.js';
import { AppError } from '../shared/domain/errors.js';
import type { UserRole } from '../shared/domain/auth.js';
import { CustomerDirectory } from '../modules/identity/application/customer-directory.js';
import { SellerAccounts } from '../modules/identity/application/seller-accounts.js';
import { RegisterUserUseCase } from '../modules/identity/application/use-cases/register-user.js';
import { PgUserRepository } from '../modules/identity/infra/persistence/pg-user-repository.js';
import { ScryptPasswordHasher } from '../modules/identity/infra/security/scrypt-password-hasher.js';
import { CreateEmployeeUseCase } from '../modules/employees/application/use-cases/create-employee.js';
import { SellerDirectory } from '../modules/employees/application/seller-directory.js';
import { PgEmployeeRepository } from '../modules/employees/infra/persistence/pg-employee-repository.js';
import { PgSalesGoalRepository } from '../modules/employees/infra/persistence/pg-sales-goal-repository.js';
import { createGoal } from '../modules/employees/domain/goal.js';
import { InventoryFacade } from '../modules/inventory/application/inventory-facade.js';
import { CreateProductUseCase } from '../modules/inventory/application/use-cases/create-product.js';
import { PgProductRepository } from '../modules/inventory/infra/persistence/pg-product-repository.js';
import { PgStockMovementRepository } from '../modules/inventory/infra/persistence/pg-stock-movement-repository.js';
import { CancelSaleUseCase } from '../modules/sales/application/use-cases/cancel-sale.js';
import { CreateSaleUseCase } from '../modules/sales/application/use-cases/create-sale.js';
import { PlaceOnlineOrderUseCase } from '../modules/sales/application/use-cases/place-online-order.js';
import { PgSaleRepository } from '../modules/sales/infra/persistence/pg-sale-repository.js';
import { SEED_CUSTOMERS, SEED_EMPLOYEES, SEED_PRODUCTS, SEED_VEHICLE_PRODUCTS } from './seed-data.js';

const DAYS_OF_HISTORY = 60;

/** Fotos dos produtos do seed. Vale para src/scripts e dist/scripts (os dois ficam 2 níveis abaixo). */
export const SEED_IMAGES_DIR = resolve(import.meta.dirname, '../../database/seed-images');

export interface SeedCredentials {
  adminEmail: string;
  adminPassword: string;
  sellerEmail: string;
  sellerPassword: string;
  customerEmail: string;
  customerPassword: string;
}

/** PRNG determinístico (mulberry32): o seed gera SEMPRE os mesmos dados — facilita comparar relatórios. */
function createRandom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)]!;
  const weighted = <T>(items: readonly T[], weight: (item: T) => number): T => {
    const total = items.reduce((sum, item) => sum + weight(item), 0);
    let roll = next() * total;
    for (const item of items) {
      roll -= weight(item);
      if (roll <= 0) return item;
    }
    return items[items.length - 1]!;
  };
  return { next, int, pick, weighted };
}

/**
 * Popula o banco com dados de demonstração. Idempotente: cada etapa só roda se a tabela estiver vazia.
 * Recebe o Database pronto (injeção de dependência) — pode ser usado pelo script CLI ou por testes.
 */
export async function runSeed(
  db: Database,
  credentials: SeedCredentials,
  log: (message: string) => void = console.log,
): Promise<void> {
  const uow = new PgUnitOfWork(db);
  const random = createRandom(2026);

  const users = new PgUserRepository(db);
  const products = new PgProductRepository(db);
  const movements = new PgStockMovementRepository(db);
  const employees = new PgEmployeeRepository(db);
  const sales = new PgSaleRepository(db);
  const goals = new PgSalesGoalRepository(db);
  const inventory = new InventoryFacade(products, movements);

  const customers = new CustomerDirectory(users);
  const registerUser = new RegisterUserUseCase(users, new ScryptPasswordHasher());
  const sellerAccounts = new SellerAccounts(users, registerUser);
  const createProduct = new CreateProductUseCase(uow, products, movements);
  const createEmployee = new CreateEmployeeUseCase(uow, employees, sellerAccounts);
  const createSale = new CreateSaleUseCase(uow, sales, inventory, new SellerDirectory(employees), customers);
  const placeOnlineOrder = new PlaceOnlineOrderUseCase(uow, sales, inventory, customers);
  const cancelSale = new CancelSaleUseCase(uow, sales, inventory);

  {
    // 1) Usuários ---------------------------------------------------------------
    const ensureUser = async (name: string, email: string, password: string, role: UserRole) => {
      const existing = await users.findByEmail(email);
      if (existing) return existing.id;
      const created = await registerUser.execute({ name, email, password, role });
      log(`  usuário ${role} criado: ${email}`);
      return created.id;
    };
    const adminId = await ensureUser('Administrador', credentials.adminEmail, credentials.adminPassword, 'ADMIN');
    const customerId = await ensureUser(
      'Cliente Demonstração',
      credentials.customerEmail,
      credentials.customerPassword,
      'CUSTOMER',
    );

    // 2) Funcionários = vendedores, cada um com o PRÓPRIO login ------------------------
    // O primeiro usa o e-mail de SEED_SELLER_EMAIL (login de demonstração); os demais, o próprio
    // e-mail. Todos com a senha SEED_SELLER_PASSWORD.
    const { total: employeeCount } = await employees.list({ page: 1, pageSize: 1, includeInactive: true });
    if (employeeCount === 0) {
      for (const [index, { salesWeight, ...employee }] of SEED_EMPLOYEES.entries()) {
        const created = await createEmployee.execute({
          ...employee,
          email: index === 0 ? credentials.sellerEmail : employee.email,
          phone: `(11) 98801-100${index + 1}`,
          password: credentials.sellerPassword,
        });

        // Metas dos últimos 3 meses (incluindo o atual), proporcionais ao "peso" de vendas de cada
        // um: R$ 6.000 por ponto de peso. Assim alguns meses batem a meta e outros ficam abaixo.
        const now = new Date();
        for (let monthsAgo = 2; monthsAgo >= 0; monthsAgo--) {
          const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
          await goals.upsert(
            createGoal({
              employeeId: created.id,
              month: month.toISOString().slice(0, 7),
              targetCents: salesWeight * 600_000,
              setBy: adminId,
            }),
          );
        }
      }
      log(`  ${SEED_EMPLOYEES.length} vendedores criados, com login, telefone e metas (demo: ${credentials.sellerEmail})`);
    }

    // 3) Produtos -----------------------------------------------------------------
    // Genéricas (servem em qualquer carro) + específicas de cada modelo.
    const allSeedProducts = [...SEED_PRODUCTS, ...SEED_VEHICLE_PRODUCTS];
    const { total: productCount } = await products.list({ page: 1, pageSize: 1, includeInactive: true });
    if (productCount === 0) {
      for (const product of allSeedProducts) {
        await createProduct.execute({ ...product, userId: adminId });
      }
      await db.query(`UPDATE products SET created_at = now() - INTERVAL '${DAYS_OF_HISTORY + 1} days'`);
      await db.query(`UPDATE stock_movements SET created_at = now() - INTERVAL '${DAYS_OF_HISTORY + 1} days'`);
      log(`  ${allSeedProducts.length} produtos criados com estoque inicial`);
    } else {
      // Banco já populado (ex.: deploy): acrescenta só os produtos do seed que ainda não existem.
      // findBySku acha também os desativados, então um produto que o admin desligou não volta.
      let added = 0;
      for (const product of allSeedProducts) {
        if (await products.findBySku(product.sku)) continue;
        await createProduct.execute({ ...product, userId: adminId });
        added++;
      }
      if (added > 0) log(`  ${added} produtos novos do seed acrescentados`);
    }

    // 3b) Fotos reais dos produtos (seed-images/<SKU>.jpg; créditos em seed-images/CREDITS.md).
    // Roda também em banco já populado: só põe foto em produto do seed que ainda não tem.
    const productImages = new PgImageStore(db, 'product_images', 'product_id');
    let photos = 0;
    for (const { sku } of allSeedProducts) {
      const file = resolve(SEED_IMAGES_DIR, `${sku}.jpg`);
      if (!existsSync(file)) continue;
      const product = await products.findBySku(sku);
      if (!product || (await productImages.find(product.id))) continue;
      await productImages.save(product.id, createImage('image/jpeg', readFileSync(file), PRODUCT_IMAGE_MAX_BYTES));
      photos++;
    }
    if (photos > 0) log(`  ${photos} fotos de produto adicionadas`);

    // 4) Vendas simuladas (via casos de uso => estoque, movimentações e comissão consistentes)
    const salesCount = await sales.list({ page: 1, pageSize: 1 });
    if (salesCount.total === 0) {
      const sellerRows = (await employees.list({ page: 1, pageSize: 50 })).items;
      const sellers = sellerRows.map((employee) => ({
        id: employee.id,
        userId: employee.userId,
        weight: SEED_EMPLOYEES.find((seed) => seed.name === employee.name)?.salesWeight ?? 1,
      }));
      const catalog = (await products.list({ page: 1, pageSize: 100 })).items;

      let created = 0;
      let cancelled = 0;
      let skipped = 0;

      for (let daysAgo = DAYS_OF_HISTORY; daysAgo >= 0; daysAgo--) {
        const salesToday = random.int(0, 4);
        for (let n = 0; n < salesToday; n++) {
          const itemCount = random.int(1, 3);
          const chosen = new Map<string, number>();
          while (chosen.size < itemCount) {
            const product = random.pick(catalog);
            chosen.set(product.id, product.priceCents > 200_000 ? 1 : random.int(1, 2));
          }

          try {
            // Mesma ordem de sorteios de antes: o histórico gerado continua idêntico.
            const seller = random.weighted(sellers, (candidate) => candidate.weight);
            const customerName = random.next() < 0.7 ? random.pick(SEED_CUSTOMERS) : null;
            // 80% das vendas o próprio vendedor registra no login dele; 20% o admin lança por ele.
            const bySeller = random.next() < 0.8 && seller.userId !== null;
            const sale = await createSale.execute({
              employeeId: seller.id,
              customerName,
              items: [...chosen].map(([productId, quantity]) => ({ productId, quantity })),
              actor: bySeller ? { id: seller.userId!, role: 'SELLER' } : { id: adminId, role: 'ADMIN' },
            });

            // Retroage a data da venda e das movimentações para simular o histórico.
            const hour = random.int(9, 18);
            const minute = random.int(0, 59);
            await db.query(
              `UPDATE sales
                  SET created_at = LEAST(((CURRENT_DATE - $2::int) + make_interval(hours => $3, mins => $4))::timestamptz, now())
                WHERE id = $1`,
              [sale.id, daysAgo, hour, minute],
            );
            await db.query(
              `UPDATE stock_movements SET created_at = (SELECT created_at FROM sales WHERE id = $1)
                WHERE reference_id = $1`,
              [sale.id],
            );
            created++;

            if (random.next() < 0.05) {
              await cancelSale.execute({ saleId: sale.id, userId: adminId, reason: 'Cliente desistiu da compra' });
              await db.query(
                `UPDATE sales SET cancelled_at = LEAST(created_at + INTERVAL '2 hours', now()) WHERE id = $1`,
                [sale.id],
              );
              await db.query(
                `UPDATE stock_movements SET created_at = (SELECT cancelled_at FROM sales WHERE id = $1)
                  WHERE reference_id = $1 AND type = 'SALE_CANCEL'`,
                [sale.id],
              );
              cancelled++;
            }
          } catch (error) {
            // Estoque acabou para algum item: no mundo real a venda também seria recusada.
            if (error instanceof AppError && error.kind === 'BUSINESS_RULE') {
              skipped++;
              continue;
            }
            throw error;
          }
        }
      }
      log(`  ${created} vendas simuladas (${cancelled} canceladas, ${skipped} recusadas por falta de estoque)`);

      // 5) Pedidos da loja online do cliente de demonstração (aparecem em "Meus pedidos").
      // Rodam DEPOIS das vendas de balcão para não alterar a sequência determinística acima.
      let online = 0;
      for (const daysAgo of [20, 9, 3]) {
        const product = random.pick(catalog.filter((item) => item.priceCents < 100_000));
        try {
          const order = await placeOnlineOrder.execute({
            customerId,
            items: [{ productId: product.id, quantity: 1 }],
          });
          await db.query(
            `UPDATE sales SET created_at = LEAST(((CURRENT_DATE - $2::int) + INTERVAL '20 hours')::timestamptz, now())
              WHERE id = $1`,
            [order.id, daysAgo],
          );
          await db.query(
            `UPDATE stock_movements SET created_at = (SELECT created_at FROM sales WHERE id = $1)
              WHERE reference_id = $1`,
            [order.id],
          );
          online++;
        } catch (error) {
          if (error instanceof AppError && error.kind === 'BUSINESS_RULE') continue;
          throw error;
        }
      }
      log(`  ${online} pedidos online do cliente de demonstração`);
    }

    log('Seed concluído.');
  }
}
