import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CatalogProductDto } from '../../src/modules/inventory/application/use-cases/browse-catalog.js';
import type { VehicleListDto } from '../../src/modules/inventory/application/use-cases/list-vehicle-models.js';
import type { ProductDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, type TestApp } from './support/test-app.js';

/*
 * Modelos de carro e compatibilidade: "peças para o Gol", "peças genéricas" e o cadastro
 * de compatibilidade pelo admin.
 */
describe('modelos de carro e compatibilidade', () => {
  let app: TestApp;
  let admin: ApiClient;
  let customer: ApiClient;

  const product = (sku: string, vehicleSlugs?: string[]) => ({
    sku,
    name: `Peça ${sku}`,
    category: 'Visual',
    priceCents: 10_000,
    costCents: 5_000,
    minStock: 1,
    initialStock: 5,
    ...(vehicleSlugs ? { vehicleSlugs } : {}),
  });

  const catalog = async (query: string) =>
    (await app.api.get<Page<CatalogProductDto>>(`/store/products?${query}`)).body.items.map((item) => item.sku);

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();
    customer = await app.loginAsCustomer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lista os modelos na ordem de exibição, com contagem de peças (rota pública)', async () => {
    const response = await app.api.get<VehicleListDto>('/store/vehicles');

    expect(response.status).toBe(200);
    expect(response.body.models.map((model) => model.slug)).toEqual([
      'polo', 'gol', 'ka', 'fox', 'jetta', 'astra', 'civic', 'sandero',
    ]);
    expect(response.body.models[1]).toMatchObject({ make: 'Volkswagen', name: 'Gol', productCount: expect.any(Number) });
    expect(response.body.genericCount).toEqual(expect.any(Number));
  });

  it('o total conta cada peça uma vez, mesmo a que serve em vários modelos', async () => {
    // SKU fora do padrão "FIT-" para não aparecer nas buscas dos outros testes.
    await admin.post('/products', product('MULTI-VW-TOTAL', ['gol', 'fox', 'polo']));

    const vehicles = (await app.api.get<VehicleListDto>('/store/vehicles')).body;
    const catalogTotal = (await app.api.get<Page<CatalogProductDto>>('/store/products?pageSize=1')).body.total;

    expect(vehicles.totalCount).toBe(catalogTotal);
    const summed = vehicles.genericCount + vehicles.models.reduce((sum, model) => sum + model.productCount, 0);
    expect(summed).toBeGreaterThan(vehicles.totalCount);
  });

  it('cadastra a compatibilidade normalizada (minúsculas, sem repetição, em ordem)', async () => {
    const response = await admin.post<ProductDto>('/products', product('FIT-GOL-FOX', ['GOL', 'fox', 'gol']));

    expect(response.status).toBe(201);
    expect(response.body.vehicleSlugs).toEqual(['fox', 'gol']);
  });

  it('filtra a vitrine pelo modelo e separa as genéricas', async () => {
    await admin.post('/products', product('FIT-UNIVERSAL'));

    expect(await catalog('vehicle=gol&search=FIT-')).toEqual(['FIT-GOL-FOX']);
    expect(await catalog('vehicle=fox&search=FIT-')).toEqual(['FIT-GOL-FOX']);
    expect(await catalog('vehicle=civic&search=FIT-')).toEqual([]);
    expect(await catalog('vehicle=generic&search=FIT-')).toEqual(['FIT-UNIVERSAL']);
    // Sem filtro de carro, aparecem as duas.
    expect((await catalog('search=FIT-')).sort()).toEqual(['FIT-GOL-FOX', 'FIT-UNIVERSAL']);
  });

  it('a busca por texto encontra a peça pelo modelo ou pela marca do carro', async () => {
    // Nem o nome nem o SKU citam o carro: só a compatibilidade liga a peça ao Civic.
    await admin.post('/products', product('BUSCA-CARRO', ['civic']));

    expect(await catalog('search=civic&pageSize=100')).toContain('BUSCA-CARRO');
    expect(await catalog('search=honda&pageSize=100')).toContain('BUSCA-CARRO');
    expect(await catalog('search=sandero&pageSize=100')).not.toContain('BUSCA-CARRO');
  });

  it('a vitrine informa em quais carros a peça serve', async () => {
    const [item] = (await app.api.get<Page<CatalogProductDto>>('/store/products?search=FIT-GOL-FOX')).body.items;
    expect(item?.vehicleSlugs).toEqual(['fox', 'gol']);
  });

  it('o admin troca a compatibilidade; lista vazia volta a ser genérica', async () => {
    const created = await admin.post<ProductDto>('/products', product('FIT-TROCA', ['astra']));
    const id = created.body.id;

    const toCivic = await admin.put<ProductDto>(`/products/${id}`, { vehicleSlugs: ['civic'] });
    expect(toCivic.body.vehicleSlugs).toEqual(['civic']);
    expect(await catalog('vehicle=civic&search=FIT-TROCA')).toEqual(['FIT-TROCA']);
    expect(await catalog('vehicle=astra&search=FIT-TROCA')).toEqual([]);

    const generic = await admin.put<ProductDto>(`/products/${id}`, { vehicleSlugs: [] });
    expect(generic.body.vehicleSlugs).toEqual([]);
    expect(await catalog('vehicle=generic&search=FIT-TROCA')).toEqual(['FIT-TROCA']);

    // Editar outro campo sem mandar vehicleSlugs não mexe na compatibilidade.
    await admin.put(`/products/${id}`, { vehicleSlugs: ['sandero'] });
    const renamed = await admin.put<ProductDto>(`/products/${id}`, { name: 'Peça renomeada' });
    expect(renamed.body.vehicleSlugs).toEqual(['sandero']);
  });

  it('recusa modelo inexistente e o slug reservado "generic" (400)', async () => {
    expect((await admin.post('/products', product('FIT-FUSCA', ['fusca']))).status).toBe(400);
    expect((await admin.post('/products', product('FIT-GENERIC', ['generic']))).status).toBe(400);

    const created = await admin.post<ProductDto>('/products', product('FIT-VALIDA', ['polo']));
    expect((await admin.put(`/products/${created.body.id}`, { vehicleSlugs: ['fusca'] })).status).toBe(400);
    // A compatibilidade anterior continua intacta.
    expect((await admin.get<ProductDto>(`/products/${created.body.id}`)).body.vehicleSlugs).toEqual(['polo']);
  });

  it('a contagem do modelo acompanha as peças ativas', async () => {
    const before = (await app.api.get<VehicleListDto>('/store/vehicles')).body;
    const jettaBefore = before.models.find((model) => model.slug === 'jetta')!.productCount;

    const created = await admin.post<ProductDto>('/products', product('FIT-JETTA', ['jetta']));
    let after = (await app.api.get<VehicleListDto>('/store/vehicles')).body;
    expect(after.models.find((model) => model.slug === 'jetta')!.productCount).toBe(jettaBefore + 1);

    await admin.put(`/products/${created.body.id}`, { active: false });
    after = (await app.api.get<VehicleListDto>('/store/vehicles')).body;
    expect(after.models.find((model) => model.slug === 'jetta')!.productCount).toBe(jettaBefore);
  });

  it('a venda baixa o estoque sem perder a compatibilidade', async () => {
    const created = await admin.post<ProductDto>('/products', product('FIT-VENDA', ['ka']));

    const order = await customer.post('/store/orders', { items: [{ productId: created.body.id, quantity: 2 }] });
    expect(order.status).toBe(201);

    const after = await admin.get<ProductDto>(`/products/${created.body.id}`);
    expect(after.body).toMatchObject({ stockQuantity: 3, vehicleSlugs: ['ka'] });
  });

  it('a gestão também filtra por modelo', async () => {
    const response = await admin.get<Page<ProductDto>>('/products?vehicle=gol&search=FIT-');
    expect(response.body.items.map((item) => item.sku)).toEqual(['FIT-GOL-FOX']);
  });
});
