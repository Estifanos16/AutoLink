import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { Role } from '@prisma/client';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

let app: FastifyInstance;

const PASSWORD = 'correct-horse-battery';
const RUN = `kn${Date.now().toString(36)}`;

let ipCounter = 0;
function nextIp() {
  ipCounter += 1;
  return `10.241.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`;
}

interface InjectOpts {
  method: string;
  url: string;
  headers?: Record<string, string>;
  payload?: unknown;
  ip?: string;
}

function inject(options: InjectOpts) {
  const { ip, ...rest } = options;
  return app.inject({
    ...(rest as Record<string, unknown>),
    remoteAddress: ip ?? nextIp(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
}

let adminToken = '';
let driverToken = '';
let brandId = '';
let modelId = '';
let adminId = '';

const auth = (token: string) => ({ authorization: `Bearer ${token}` });

async function login(email: string) {
  const res = await inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: { identifier: email, password: PASSWORD },
  });
  expect(res.statusCode).toBe(200);
  return res.json().token as string;
}

beforeAll(async () => {
  app = await buildApp();

  const brand = await prisma.vehicleBrand.upsert({
    where: { name: `KnowledgeBrand-${RUN}` },
    update: {},
    create: { name: `KnowledgeBrand-${RUN}` },
  });
  brandId = brand.id;

  const model = await prisma.vehicleModel.upsert({
    where: { brandId_name: { brandId, name: `KnowledgeModel-${RUN}` } },
    update: {},
    create: { brandId, name: `KnowledgeModel-${RUN}`, description: 'Test model' },
  });
  modelId = model.id;

  const passwordHash = await hashPassword(PASSWORD);

  const admin = await prisma.user.upsert({
    where: { email: `kn-admin-${RUN}@example.com` },
    update: {},
    create: {
      name: 'KN Admin',
      email: `kn-admin-${RUN}@example.com`,
      passwordHash,
      role: Role.ADMIN,
    },
  });
  adminId = admin.id;

  await prisma.user.upsert({
    where: { email: `kn-driver-${RUN}@example.com` },
    update: {},
    create: {
      name: 'KN Driver',
      email: `kn-driver-${RUN}@example.com`,
      passwordHash,
      role: Role.DRIVER,
    },
  });

  adminToken = await login(`kn-admin-${RUN}@example.com`);
  driverToken = await login(`kn-driver-${RUN}@example.com`);
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

// ---------- Fixtures created through the API under test ----------

async function createGeneration(name: string, extra: Record<string, unknown> = {}) {
  const res = await inject({
    method: 'POST',
    url: '/api/v1/admin/vehicles/generations',
    headers: auth(adminToken),
    payload: { modelId, name, ...extra },
  });
  expect(res.statusCode).toBe(201);
  return res.json();
}

async function createSystem(name: string, slug: string) {
  const res = await inject({
    method: 'POST',
    url: '/api/v1/admin/knowledge/systems',
    headers: auth(adminToken),
    payload: { name, slug, category: 'Test' },
  });
  expect(res.statusCode).toBe(201);
  return res.json();
}

// ---------- Public vehicle data ----------

describe('public generations & configurations', () => {
  it('lists generations for a model and 404s for unknown models', async () => {
    const gen = await createGeneration(`Gen-${RUN}-A`, {
      chassisCode: 'TEST-CHASSIS',
      yearStart: 2010,
      yearEnd: 2015,
    });
    await createGeneration(`Gen-${RUN}-B`, { yearStart: 2016, yearEnd: 2020 });

    const res = await inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${modelId}/generations`,
    });
    expect(res.statusCode).toBe(200);
    const names = res.json().data.map((g: { name: string }) => g.name);
    expect(names).toContain(`Gen-${RUN}-A`);
    expect(names).toContain(`Gen-${RUN}-B`);
    expect(gen.chassisCode).toBe('TEST-CHASSIS');

    const missing = await inject({
      method: 'GET',
      url: '/api/v1/vehicles/models/00000000-0000-0000-0000-000000000000/generations',
    });
    expect(missing.statusCode).toBe(404);
  });

  it('returns generation detail with configurations', async () => {
    const gen = await createGeneration(`Gen-${RUN}-C`);
    const cfgRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/vehicles/configurations',
      headers: auth(adminToken),
      payload: {
        modelId,
        generationId: gen.id,
        name: `Cfg-${RUN}-1`,
        engineType: 'Petrol',
        displacementCc: 2000,
        cylinders: 4,
        horsepower: 150,
        transmission: 'Automatic',
        drivetrain: 'FWD',
      },
    });
    expect(cfgRes.statusCode).toBe(201);

    const res = await inject({
      method: 'GET',
      url: `/api/v1/vehicles/generations/${gen.id}`,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.name).toBe(`Gen-${RUN}-C`);
    expect(body.configurations).toHaveLength(1);
    expect(body.configurations[0].name).toBe(`Cfg-${RUN}-1`);
    expect(body.configurations[0].horsepower).toBe(150);
  });

  it('lists configurations for a model', async () => {
    const res = await inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${modelId}/configurations`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.length).toBeGreaterThan(0);
  });
});

// ---------- Public knowledge ----------

describe('public knowledge endpoints', () => {
  it('lists systems and system detail with components', async () => {
    const sys = await createSystem(`Braking-${RUN}`, `braking-${RUN}`);
    const compRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/components',
      headers: auth(adminToken),
      payload: {
        systemId: sys.id,
        name: `Brake Pads-${RUN}`,
        purpose: 'Friction material',
        location: 'Wheel hubs',
      },
    });
    expect(compRes.statusCode).toBe(201);

    const list = await inject({ method: 'GET', url: '/api/v1/knowledge/systems' });
    expect(list.statusCode).toBe(200);
    expect(list.json().data.some((s: { slug: string }) => s.slug === `braking-${RUN}`)).toBe(true);

    const detail = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems/${sys.id}`,
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().components.map((c: { name: string }) => c.name)).toContain(
      `Brake Pads-${RUN}`,
    );
  });

  it('only returns published procedures and problems publicly', async () => {
    const sysRes = await inject({ method: 'GET', url: '/api/v1/knowledge/systems' });
    const sys = sysRes.json().data.find((s: { slug: string }) => s.slug === `braking-${RUN}`);

    const procRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/procedures',
      headers: auth(adminToken),
      payload: {
        title: `Brake Pad Replacement-${RUN}`,
        content: 'Step 1: jack up car. Step 2: remove wheel.',
        systemId: sys.id,
        intervalKm: 50000,
        vehicleModelIds: [modelId],
      },
    });
    expect(procRes.statusCode).toBe(201);
    const procedure = procRes.json();
    expect(procedure.isPublished).toBe(false);

    // Unpublished -> invisible publicly
    const before = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/procedures?modelId=${modelId}`,
    });
    expect(before.json().data).toHaveLength(0);

    // Publish -> visible with vehicle link
    const pub = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/procedures/${procedure.id}`,
      headers: auth(adminToken),
      payload: { isPublished: true },
    });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().isPublished).toBe(true);
    expect(pub.json().publishedAt).not.toBeNull();
    expect(pub.json().vehicles.map((v: { id: string }) => v.id)).toContain(modelId);

    const after = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/procedures?modelId=${modelId}`,
    });
    expect(after.json().data).toHaveLength(1);
    expect(after.json().data[0].title).toBe(`Brake Pad Replacement-${RUN}`);

    // Problem flow
    const probRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/problems',
      headers: auth(adminToken),
      payload: {
        title: `Squealing Brakes-${RUN}`,
        symptoms: 'High-pitched noise when braking',
        possibleCauses: ['Worn pads', 'Glazed rotors'],
        diagnosticSteps: ['Inspect pad thickness', 'Check rotor surface'],
        safetyWarnings: ['Do not work under unsupported vehicle'],
        severity: 'MEDIUM',
        systemId: sys.id,
        vehicleModelIds: [modelId],
      },
    });
    expect(probRes.statusCode).toBe(201);
    const problem = probRes.json();

    const probPub = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/problems/${problem.id}`,
      headers: auth(adminToken),
      payload: { isPublished: true },
    });
    expect(probPub.statusCode).toBe(200);

    const probs2 = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/problems?modelId=${modelId}&search=Squealing`,
    });
    expect(probs2.statusCode).toBe(200);
    expect(probs2.json().data).toHaveLength(1);
    expect(probs2.json().data[0].possibleCauses).toContain('Worn pads');
  });

  it('lists media and returns model overview aggregate', async () => {
    const mediaRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/media',
      headers: auth(adminToken),
      payload: {
        type: 'DIAGRAM',
        url: `https://example.com/diagrams/brake-${RUN}.png`,
        title: 'Brake diagram',
        license: 'CC-BY-4.0',
        attribution: 'AutoLink test',
        ownerType: 'VehicleModel',
        ownerId: modelId,
      },
    });
    expect(mediaRes.statusCode).toBe(201);

    const media = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/media?ownerType=VehicleModel&ownerId=${modelId}`,
    });
    expect(media.statusCode).toBe(200);
    expect(media.json().data).toHaveLength(1);

    const overview = await inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${modelId}/overview`,
    });
    expect(overview.statusCode).toBe(200);
    const body = overview.json();
    expect(body.model.id).toBe(modelId);
    expect(body.generations.length).toBeGreaterThan(0);
    expect(body.configurations.length).toBeGreaterThan(0);
    expect(body.systems.length).toBeGreaterThan(0);
    expect(body.procedures).toHaveLength(1);
    expect(body.problems).toHaveLength(1);
    expect(body.media).toHaveLength(1);
  });
});

// ---------- Admin authorization ----------

describe('admin authorization', () => {
  it('rejects unauthenticated and driver requests on admin endpoints', async () => {
    const noAuth = await inject({ method: 'GET', url: '/api/v1/admin/knowledge/systems' });
    expect(noAuth.statusCode).toBe(401);

    const driver = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems',
      headers: auth(driverToken),
    });
    expect(driver.statusCode).toBe(403);

    const driverWrite = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(driverToken),
      payload: { entityType: 'systems', records: [{ name: 'X' }] },
    });
    expect(driverWrite.statusCode).toBe(403);
  });
});

// ---------- Admin CRUD ----------

describe('admin CRUD', () => {
  it('full generation lifecycle incl. duplicate 409 and deactivate', async () => {
    const gen = await createGeneration(`Lifecycle-${RUN}`);

    const dup = await inject({
      method: 'POST',
      url: '/api/v1/admin/vehicles/generations',
      headers: auth(adminToken),
      payload: { modelId, name: `Lifecycle-${RUN}` },
    });
    expect(dup.statusCode).toBe(409);

    const patch = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/vehicles/generations/${gen.id}`,
      headers: auth(adminToken),
      payload: { isActive: false, yearStart: 2001 },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().isActive).toBe(false);

    // Inactive generation hidden publicly
    const pub = await inject({
      method: 'GET',
      url: `/api/v1/vehicles/models/${modelId}/generations`,
    });
    expect(pub.json().data.map((g: { name: string }) => g.name)).not.toContain(
      `Lifecycle-${RUN}`,
    );

    const del = await inject({
      method: 'DELETE',
      url: `/api/v1/admin/vehicles/generations/${gen.id}`,
      headers: auth(adminToken),
    });
    expect(del.statusCode).toBe(204);
  });

  it('validates configuration generation belongs to the model', async () => {
    const genA = await createGeneration(`GenA-${RUN}`);
    const otherModel = await prisma.vehicleModel.create({
      data: { brandId, name: `OtherModel-${RUN}` },
    });
    const genB = await prisma.vehicleGeneration.create({
      data: { modelId: otherModel.id, name: `GenB-${RUN}` },
    });

    const bad = await inject({
      method: 'POST',
      url: '/api/v1/admin/vehicles/configurations',
      headers: auth(adminToken),
      payload: { modelId, generationId: genB.id, name: `BadCfg-${RUN}` },
    });
    expect(bad.statusCode).toBe(404);

    const good = await inject({
      method: 'POST',
      url: '/api/v1/admin/vehicles/configurations',
      headers: auth(adminToken),
      payload: { modelId, generationId: genA.id, name: `GoodCfg-${RUN}` },
    });
    expect(good.statusCode).toBe(201);
    void genA;
  });

  it('manages components and blocks deleting a system that has components', async () => {
    const sys = await createSystem(`HVAC-${RUN}`, `hvac-${RUN}`);
    await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/components',
      headers: auth(adminToken),
      payload: { systemId: sys.id, name: `Compressor-${RUN}` },
    });

    const del = await inject({
      method: 'DELETE',
      url: `/api/v1/admin/knowledge/systems/${sys.id}`,
      headers: auth(adminToken),
    });
    expect(del.statusCode).toBe(409);

    // deactivate component then system delete still blocked; delete component first
    const comps = await inject({
      method: 'GET',
      url: `/api/v1/admin/knowledge/components?systemId=${sys.id}`,
      headers: auth(adminToken),
    });
    const compId = comps.json().data[0].id;
    const delComp = await inject({
      method: 'DELETE',
      url: `/api/v1/admin/knowledge/components/${compId}`,
      headers: auth(adminToken),
    });
    expect(delComp.statusCode).toBe(204);

    const delSys = await inject({
      method: 'DELETE',
      url: `/api/v1/admin/knowledge/systems/${sys.id}`,
      headers: auth(adminToken),
    });
    expect(delSys.statusCode).toBe(204);
  });

  it('media duplicate URL returns 409 and dataset sources CRUD works', async () => {
    const url = `https://example.com/media/dup-${RUN}.png`;
    const first = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/media',
      headers: auth(adminToken),
      payload: { type: 'IMAGE', url },
    });
    expect(first.statusCode).toBe(201);

    const dup = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/media',
      headers: auth(adminToken),
      payload: { type: 'IMAGE', url },
    });
    expect(dup.statusCode).toBe(409);

    const src = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/dataset-sources',
      headers: auth(adminToken),
      payload: {
        name: `Source-${RUN}`,
        license: 'CC-BY-4.0',
        attribution: 'Test attribution',
        url: 'https://example.com/dataset',
      },
    });
    expect(src.statusCode).toBe(201);
    const sourceId = src.json().id;

    const list = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/dataset-sources',
      headers: auth(adminToken),
    });
    expect(list.json().data.some((s: { id: string }) => s.id === sourceId)).toBe(true);

    const patch = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/dataset-sources/${sourceId}`,
      headers: auth(adminToken),
      payload: { description: 'Updated description' },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().description).toBe('Updated description');
  });
});

// ---------- Guide vehicle links ----------

describe('guide vehicle links', () => {
  it('links a guide to models and filters public guide list', async () => {
    const guideRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/guides',
      headers: auth(adminToken),
      payload: {
        title: `Linked Guide-${RUN}`,
        content: 'Guide content about the test model.',
        category: 'Maintenance',
      },
    });
    expect(guideRes.statusCode).toBe(201);
    const guide = guideRes.json();

    const link = await inject({
      method: 'PUT',
      url: `/api/v1/admin/guides/${guide.id}/vehicles`,
      headers: auth(adminToken),
      payload: { modelIds: [modelId] },
    });
    expect(link.statusCode).toBe(200);
    expect(link.json().vehicles.map((v: { id: string }) => v.id)).toContain(modelId);

    // Publish so it appears publicly
    await inject({
      method: 'PATCH',
      url: `/api/v1/admin/guides/${guide.id}/status`,
      headers: auth(adminToken),
      payload: { isPublished: true },
    });

    const filtered = await inject({
      method: 'GET',
      url: `/api/v1/guides?modelId=${modelId}`,
    });
    expect(filtered.json().data.some((g: { id: string }) => g.id === guide.id)).toBe(true);

    const detail = await inject({
      method: 'GET',
      url: `/api/v1/guides/${guide.id}`,
    });
    expect(detail.json().vehicles).toHaveLength(1);

    // Unlink all
    const unlink = await inject({
      method: 'PUT',
      url: `/api/v1/admin/guides/${guide.id}/vehicles`,
      headers: auth(adminToken),
      payload: { modelIds: [] },
    });
    expect(unlink.statusCode).toBe(200);
    expect(unlink.json().vehicles).toHaveLength(0);
  });
});

// ---------- Imports ----------

describe('bulk imports', () => {
  it('dry run validates without writing and records a batch', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: {
        entityType: 'systems',
        dryRun: true,
        sourceName: 'Test dry run',
        records: [
          { name: `DryRunSys-${RUN}`, slug: `dryrun-${RUN}` },
          { name: '' },
        ],
      },
    });
    expect(res.statusCode).toBe(200);
    const batch = res.json();
    expect(batch.status).toBe('VALIDATED');
    expect(batch.dryRun).toBe(true);
    expect(batch.imported).toBe(1);
    expect(batch.failed).toBe(1);
    expect(batch.errors).toHaveLength(1);

    // Nothing written
    const sys = await prisma.vehicleSystem.findUnique({
      where: { slug: `dryrun-${RUN}` },
    });
    expect(sys).toBeNull();
  });

  it('imports systems and components from CSV idempotently', async () => {
    const csv = [
      'name,slug,category,description',
      `Fuel System ${RUN},fuel-system-${RUN},Engine,Fuel delivery`,
      ` exhaust-system-${RUN} ,exhaust-system-${RUN},,Exhaust`,
    ].join('\n');

    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: {
        entityType: 'systems',
        csv,
        fileName: 'systems.csv',
        sourceName: 'Starter dataset',
        license: 'CC0-1.0',
      },
    });
    expect(res.statusCode).toBe(201);
    const batch = res.json();
    expect(batch.status).toBe('IMPORTED');
    expect(batch.imported).toBe(2);

    // Second run -> duplicates skipped
    const again = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'systems', csv },
    });
    expect(again.json().skipped).toBe(2);
    expect(again.json().imported).toBe(0);

    // Components referencing system by name
    const compCsv = [
      'name,system,purpose,location',
      `Fuel Pump ${RUN},Fuel System ${RUN},Delivers fuel,Rear of engine bay`,
      `Fuel Filter ${RUN},fuel-system-${RUN},Filters fuel,Along fuel line`,
    ].join('\n');
    const compRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'components', csv: compCsv },
    });
    expect(compRes.json().imported).toBe(2);

    const sys = await prisma.vehicleSystem.findUnique({
      where: { slug: `fuel-system-${RUN}` },
    });
    const comps = await prisma.vehicleComponent.findMany({
      where: { systemId: sys!.id },
    });
    expect(comps).toHaveLength(2);
  });

  it('imports models, generations and configurations via name references', async () => {
    const modelCsv = `name,brand,description\nImportModel-${RUN},KnowledgeBrand-${RUN},Imported model`;
    const mRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'vehicle-models', csv: modelCsv },
    });
    expect(mRes.json().imported).toBe(1);
    const importedModel = await prisma.vehicleModel.findFirst({
      where: { name: `ImportModel-${RUN}` },
    });
    expect(importedModel).not.toBeNull();

    const genCsv = `name,model,brand,chassisCode,yearStart,yearEnd\nImpGen-${RUN},ImportModel-${RUN},KnowledgeBrand-${RUN},IMP-1,2018,2022`;
    const gRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'vehicle-generations', csv: genCsv },
    });
    expect(gRes.json().imported).toBe(1);

    const cfgCsv = `name,model,generation,engineType,fuelType,displacementCc,cylinders,horsepower,transmission,drivetrain\nImpCfg-${RUN},ImportModel-${RUN},ImpGen-${RUN},Inline-4,Petrol,1998,4,148,Manual,FWD`;
    const cRes = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'vehicle-configurations', csv: cfgCsv },
    });
    expect(cRes.json().imported).toBe(1);

    const cfg = await prisma.vehicleConfiguration.findFirst({
      where: { name: `ImpCfg-${RUN}` },
      include: { generation: true },
    });
    expect(cfg?.generation?.name).toBe(`ImpGen-${RUN}`);
    expect(cfg?.horsepower).toBe(148);
  });

  it('imports procedures unpublished with resolved vehicle links', async () => {
    const csv = [
      'title,content,system,vehicles,intervalKm,safetyNotes',
      `Oil Change ${RUN},Drain old oil and refill.,Fuel System ${RUN},KnowledgeBrand-${RUN} ImportModel-${RUN},10000,Use gloves`,
    ].join('\n');
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'procedures', csv },
    });
    expect(res.json().imported).toBe(1);

    const proc = await prisma.maintenanceProcedure.findFirst({
      where: { title: `Oil Change ${RUN}` },
      include: { vehicles: { include: { model: true } }, system: true },
    });
    expect(proc?.isPublished).toBe(false);
    expect(proc?.system?.slug).toBe(`fuel-system-${RUN}`);
    expect(proc?.vehicles[0].model.name).toBe(`ImportModel-${RUN}`);

    // Re-import -> skipped as duplicate title
    const again = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'procedures', csv },
    });
    expect(again.json().skipped).toBe(1);
  });

  it('updateExisting updates matched records instead of skipping', async () => {
    const csv = `name,slug,description\nUpdateSys-${RUN},updatesys-${RUN},v1`;
    await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'systems', csv },
    });
    const csv2 = `name,slug,description\nUpdateSys-${RUN},updatesys-${RUN},v2-updated`;
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'systems', csv: csv2, updateExisting: true },
    });
    expect(res.json().imported).toBe(1);
    const sys = await prisma.vehicleSystem.findUnique({
      where: { slug: `updatesys-${RUN}` },
    });
    expect(sys?.description).toBe('v2-updated');
  });

  it('records failures for invalid records and lists batch history', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: {
        entityType: 'components',
        records: [
          { name: 'NoSystem', system: 'DoesNotExist' },
          { name: 'ValidOne', system: 'Fuel System ' + RUN },
        ],
        fileName: 'mixed.json',
      },
    });
    const batch = res.json();
    expect(batch.failed).toBe(1);
    expect(batch.imported).toBe(1);
    expect(batch.errors[0].row).toBe(1);

    const list = await inject({
      method: 'GET',
      url: '/api/v1/admin/imports?entityType=components',
      headers: auth(adminToken),
    });
    expect(list.statusCode).toBe(200);
    expect(
      list.json().data.some((b: { id: string }) => b.id === batch.id),
    ).toBe(true);

    const detail = await inject({
      method: 'GET',
      url: `/api/v1/admin/imports/${batch.id}`,
      headers: auth(adminToken),
    });
    expect(detail.json().errors).toHaveLength(1);
  });

  it('rejects import requests without records or csv', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/imports',
      headers: auth(adminToken),
      payload: { entityType: 'systems' },
    });
    expect(res.statusCode).toBe(400);
  });
});

// ---------- Bulk system creation ----------

describe('bulk system creation', () => {
  it('creates multiple systems atomically with category and descriptions', async () => {
    const suffix = `${RUN}-bulk`;
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: {
        systems: [
          {
            name: `Bulk Engine ${suffix}`,
            slug: `bulk-engine-${suffix}`,
            category: 'Powertrain',
            description: 'Controls engine operation, including fuel and air.',
          },
          {
            name: `Bulk Transmission ${suffix}`,
            slug: `bulk-transmission-${suffix}`,
            category: 'Powertrain',
            description: 'Transfers power from the engine to the wheels.',
          },
          {
            name: `Bulk Braking ${suffix}`,
            slug: `bulk-braking-${suffix}`,
            category: 'Powertrain',
          },
        ],
      },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.count).toBe(3);
    expect(body.data).toHaveLength(3);
    expect(body.data.map((s: { slug: string }) => s.slug)).toContain(
      `bulk-engine-${suffix}`,
    );
    for (const s of body.data) {
      expect(s.category).toBe('Powertrain');
    }
    const engine = body.data.find(
      (s: { slug: string }) => s.slug === `bulk-engine-${suffix}`,
    );
    expect(engine.description).toBe(
      'Controls engine operation, including fuel and air.',
    );
    const braking = body.data.find(
      (s: { slug: string }) => s.slug === `bulk-braking-${suffix}`,
    );
    expect(braking.description).toBeNull();
  });

  it('rejects duplicate names or slugs inside the batch', async () => {
    const dupName = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: {
        systems: [
          { name: `Dup ${RUN}`, slug: `dup-a-${RUN}`, category: 'Test' },
          { name: `Dup ${RUN}`, slug: `dup-b-${RUN}`, category: 'Test' },
        ],
      },
    });
    expect(dupName.statusCode).toBe(400);

    const dupSlug = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: {
        systems: [
          { name: `DupA ${RUN}`, slug: `dupslug-${RUN}`, category: 'Test' },
          { name: `DupB ${RUN}`, slug: `dupslug-${RUN}`, category: 'Test' },
        ],
      },
    });
    expect(dupSlug.statusCode).toBe(400);
  });

  it('rejects conflicts with existing systems without writing anything', async () => {
    const existingSlug = `exists-${RUN}`;
    await createSystem(`ExistingSys-${RUN}`, existingSlug);

    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: {
        systems: [
          {
            name: `ExistingSys-${RUN}`,
            slug: `conflict-a-${RUN}`,
            category: 'Test',
          },
          {
            name: `ShouldNotPersist-${RUN}`,
            slug: `conflict-b-${RUN}`,
            category: 'Test',
          },
        ],
      },
    });
    expect(res.statusCode).toBe(409);

    // Atomic: the non-conflicting record must not have been created.
    const leaked = await prisma.vehicleSystem.findUnique({
      where: { slug: `conflict-b-${RUN}` },
    });
    expect(leaked).toBeNull();
  });

  it('validates slugs and requires a category', async () => {
    const badSlug = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: {
        systems: [
          { name: `BadSlug ${RUN}`, slug: 'NOT VALID!', category: 'Test' },
        ],
      },
    });
    expect(badSlug.statusCode).toBe(400);

    const noCategory = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: {
        systems: [{ name: `NoCat ${RUN}`, slug: `nocat-${RUN}` }],
      },
    });
    expect(noCategory.statusCode).toBe(400);

    const empty = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems/bulk',
      headers: auth(adminToken),
      payload: { systems: [] },
    });
    expect(empty.statusCode).toBe(400);
  });

  it('lists distinct non-empty categories for admins only', async () => {
    const res = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems/categories?lang=en',
      headers: auth(adminToken),
    });
    expect(res.statusCode).toBe(200);
    const cats = (res.json().data as { value: string }[]).map((c) => c.value);
    expect(cats).toContain('Powertrain');
    expect(cats).toContain('Test');
    expect(cats.every((c) => c.trim().length > 0)).toBe(true);

    // Legacy contract: no `lang` param returns plain canonical strings.
    const legacy = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems/categories',
      headers: auth(adminToken),
    });
    expect(legacy.statusCode).toBe(200);
    expect(legacy.json().data).toContain('Powertrain');
    expect(typeof legacy.json().data[0]).toBe('string');

    const anon = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems/categories',
    });
    expect(anon.statusCode).toBe(401);
    const driver = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems/categories',
      headers: auth(driverToken),
    });
    expect(driver.statusCode).toBe(403);
  });

  it('single-record CRUD still works alongside bulk creation', async () => {
    const sys = await createSystem(`SingleSys-${RUN}`, `single-${RUN}`);
    const patch = await inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/systems/${sys.id}`,
      headers: auth(adminToken),
      payload: { isActive: false },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().isActive).toBe(false);
    const del = await inject({
      method: 'DELETE',
      url: `/api/v1/admin/knowledge/systems/${sys.id}`,
      headers: auth(adminToken),
    });
    expect(del.statusCode).toBe(204);
  });
});

// ---------- System search, category filter & categories ----------

describe('system search and categories', () => {
  const alphaCat = `AlphaCat-${RUN}`;
  const betaCat = `BetaCat-${RUN}`;

  async function createSearchSystem(
    name: string,
    slug: string,
    category: string,
    description?: string,
  ) {
    const res = await inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/systems',
      headers: auth(adminToken),
      payload: { name, slug, category, description },
    });
    expect(res.statusCode).toBe(201);
    return res.json();
  }

  it('searches systems by name, slug, description and category', async () => {
    const descToken = `UniqueDescToken${RUN}`;
    await createSearchSystem(
      `Searchable Alpha ${RUN}`,
      `searchable-alpha-${RUN}`,
      alphaCat,
      `Description containing ${descToken}`,
    );
    await createSearchSystem(
      `Searchable Beta ${RUN}`,
      `searchable-beta-${RUN}`,
      betaCat,
      'Unrelated description',
    );

    const byName = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=${encodeURIComponent(`Searchable Alpha ${RUN}`)}`,
    });
    expect(byName.statusCode).toBe(200);
    const nameSlugs = byName.json().data.map((s: { slug: string }) => s.slug);
    expect(nameSlugs).toContain(`searchable-alpha-${RUN}`);
    expect(nameSlugs).not.toContain(`searchable-beta-${RUN}`);

    const bySlug = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=searchable-beta-${RUN}`,
    });
    expect(
      bySlug.json().data.some(
        (s: { slug: string }) => s.slug === `searchable-beta-${RUN}`,
      ),
    ).toBe(true);

    const byDescription = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=${descToken}`,
    });
    expect(
      byDescription.json().data.some(
        (s: { slug: string }) => s.slug === `searchable-alpha-${RUN}`,
      ),
    ).toBe(true);

    const byCategory = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=${encodeURIComponent(alphaCat)}`,
    });
    expect(
      byCategory.json().data.some(
        (s: { slug: string }) => s.slug === `searchable-alpha-${RUN}`,
      ),
    ).toBe(true);
  });

  it('filters by category, combines with search and paginates', async () => {
    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=Searchable&category=${encodeURIComponent(betaCat)}`,
    });
    expect(res.statusCode).toBe(200);
    const slugs = res.json().data.map((s: { slug: string }) => s.slug);
    expect(slugs).toContain(`searchable-beta-${RUN}`);
    expect(slugs).not.toContain(`searchable-alpha-${RUN}`);

    const paged = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=Searchable&pageSize=1&page=1`,
    });
    expect(paged.statusCode).toBe(200);
    const body = paged.json();
    expect(body.data).toHaveLength(1);
    expect(body.pagination.total).toBeGreaterThanOrEqual(2);
    expect(body.pagination.totalPages).toBeGreaterThanOrEqual(2);
  });

  it('returns empty results for non-matching searches', async () => {
    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=zzz-no-such-system-${RUN}`,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
    expect(res.json().pagination.total).toBe(0);
  });

  it('excludes inactive systems from public results', async () => {
    const sys = await createSearchSystem(
      `InactiveSys ${RUN}`,
      `inactive-${RUN}`,
      alphaCat,
    );
    await inject({
      method: 'PATCH',
      url: `/api/v1/admin/knowledge/systems/${sys.id}`,
      headers: auth(adminToken),
      payload: { isActive: false },
    });
    const res = await inject({
      method: 'GET',
      url: `/api/v1/knowledge/systems?search=inactive-${RUN}`,
    });
    expect(res.json().data).toHaveLength(0);
  });

  it('lists public categories without auth and admin search covers description', async () => {
    const cats = await inject({
      method: 'GET',
      url: '/api/v1/knowledge/systems/categories?lang=en',
    });
    expect(cats.statusCode).toBe(200);
    expect(
      (cats.json().data as { value: string }[]).map((c) => c.value),
    ).toContain(alphaCat);

    const adminSearch = await inject({
      method: 'GET',
      url: `/api/v1/admin/knowledge/systems?search=${encodeURIComponent(`UniqueDescToken${RUN}`)}`,
      headers: auth(adminToken),
    });
    expect(adminSearch.statusCode).toBe(200);
    expect(
      adminSearch.json().data.some(
        (s: { slug: string }) => s.slug === `searchable-alpha-${RUN}`,
      ),
    ).toBe(true);

    const driver = await inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge/systems?search=x',
      headers: auth(driverToken),
    });
    expect(driver.statusCode).toBe(403);
  });
});
