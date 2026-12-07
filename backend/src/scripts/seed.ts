import { z } from 'zod';
import { loadEnv } from '../config/env.js';
import { Database } from '../shared/infra/database/database.js';
import { PgUnitOfWork } from '../shared/infra/database/pg-unit-of-work.js';
import { AppError } from '../shared/domain/errors.js';
import { RegisterUserUseCase } from '../modules/identity/application/use-cases/register-user.js';
import { PgUserRepository } from '../modules/identity/infra/persistence/pg-user-repository.js';
import { ScryptPasswordHasher } from '../modules/identity/infra/security/scrypt-password-hasher.js';
import { CreateEmployeeUseCase } from '../modules/employees/application/use-cases/create-employee.js';
import { SellerDirectory } from '../modules/employees/application/seller-directory.js';
import { PgEmployeeRepository } from '../modules/employees/infra/persistence/pg-employee-repository.js';
import { InventoryFacade } from '../modules/inventory/application/inventory-facade.js';
import { CreateProductUseCase } from '../modules/inventory/application/use-cases/create-product.js';
import { PgProductRepository } from '../modules/inventory/infra/persistence/pg-product-repository.js';
import { PgStockMovementRepository } from '../modules/inventory/infra/persistence/pg-stock-movement-repository.js';
import { CancelSaleUseCase } from '../modules/sales/application/use-cases/cancel-sale.js';
import { CreateSaleUseCase } from '../modules/sales/application/use-cases/create-sale.js';
import { PgSaleRepository } from '../modules/sales/infra/persistence/pg-sale-repository.js';
import { SEED_CUSTOMERS, SEED_EMPLOYEES, SEED_PRODUCTS } from './seed-data.js';

const DAYS_OF_HISTORY = 60;

const seedEnvSchema = z.object({
  SEED_ADMIN_EMAIL: z.email().default('admin@autoparts.local'),
  SEED_ADMIN_PASSWORD: z.string().min(8),
  SEED_STANDARD_EMAIL: z.email().default('vendas@autoparts.local'),
  SEED_STANDARD_PASSWORD: z.string().min(8),
});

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

async function main() {
  const env = loadEnv();
  if (env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    throw new Error('Seed bloqueado em produção. Use --force se tiver certeza.');
  }
  const seedEnv = seedEnvSchema.parse(process.env);

  const db = new Database({ connectionString: env.DATABASE_URL, timezone: env.APP_TIMEZONE });
  const uow = new PgUnitOfWork(db);
  const random = createRandom(2026);

  const users = new PgUserRepository(db);
  const products = new PgProductRepository(db);
  const movements = new PgStockMovementRepository(db);
  const employees = new PgEmployeeRepository(db);
  const sales = new PgSaleRepository(db);
  const inventory = new InventoryFacade(products, movements);

  const registerUser = new RegisterUserUseCase(users, new ScryptPasswordHasher());
  const createProduct = new CreateProductUseCase(uow, products, movements);
  const createEmployee = new CreateEmployeeUseCase(employees);
  const createSale = new CreateSaleUseCase(uow, sales, inventory, new SellerDirectory(employees));
  const cancelSale = new CancelSaleUseCase(uow, sales, inventory);

  try {
    // 1) Usuários ---------------------------------------------------------------
    const ensureUser = async (name: string, email: string, password: string, role: 'ADMIN' | 'STANDARD') => {
      const existing = await users.findByEmail(email);
      if (existing) return existing.id;
      const created = await registerUser.execute({ name, email, password, role });
      console.log(`  usuário ${role} criado: ${email}`);
      return created.id;
    };
    const adminId = await ensureUser('Administrador', seedEnv.SEED_ADMIN_EMAIL, seedEnv.SEED_ADMIN_PASSWORD, 'ADMIN');
    const standardId = await ensureUser('Balcão de Vendas', seedEnv.SEED_STANDARD_EMAIL, seedEnv.SEED_STANDARD_PASSWORD, 'STANDARD');

    // 2) Funcionários -------------------------------------------------------------
    const { total: employeeCount } = await employees.list({ page: 1, pageSize: 1, includeInactive: true });
    if (employeeCount === 0) {
      for (const { salesWeight: _weight, ...employee } of SEED_EMPLOYEES) {
        await createEmployee.execute(employee);
      }
      console.log(`  ${SEED_EMPLOYEES.length} funcionários criados`);
    }

    // 3) Produtos -----------------------------------------------------------------
    const { total: productCount } = await products.list({ page: 1, pageSize: 1, includeInactive: true });
    if (productCount === 0) {
      for (const product of SEED_PRODUCTS) {
        await createProduct.execute({ ...product, userId: adminId });
      }
      await db.query(`UPDATE products SET created_at = now() - INTERVAL '${DAYS_OF_HISTORY + 1} days'`);
      await db.query(`UPDATE stock_movements SET created_at = now() - INTERVAL '${DAYS_OF_HISTORY + 1} days'`);
      console.log(`  ${SEED_PRODUCTS.length} produtos criados com estoque inicial`);
    }

    // 4) Vendas simuladas (via casos de uso => estoque, movimentações e comissão consistentes)
    const salesCount = await sales.list({ page: 1, pageSize: 1 });
    if (salesCount.total === 0) {
      const sellerRows = (await employees.list({ page: 1, pageSize: 50 })).items;
      const sellers = sellerRows.map((employee) => ({
        id: employee.id,
        weight: SEED_EMPLOYEES.find((seed) => seed.email === employee.email)?.salesWeight ?? 1,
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
            const sale = await createSale.execute({
              employeeId: random.weighted(sellers, (seller) => seller.weight).id,
              customerName: random.next() < 0.7 ? random.pick(SEED_CUSTOMERS) : null,
              items: [...chosen].map(([productId, quantity]) => ({ productId, quantity })),
              userId: random.next() < 0.8 ? standardId : adminId,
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
      console.log(`  ${created} vendas simuladas (${cancelled} canceladas, ${skipped} recusadas por falta de estoque)`);
    }

    console.log('Seed concluído.');
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error('Falha ao executar o seed', error);
  process.exit(1);
});
