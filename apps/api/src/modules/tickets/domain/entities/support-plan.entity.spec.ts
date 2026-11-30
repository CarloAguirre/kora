import { describe, expect, it } from 'vitest';
import { SupportPlan, type CreateSupportPlanProps } from './support-plan.entity';

const NOW = new Date('2026-11-30T12:00:00.000Z');

function createPlan(overrides: Partial<CreateSupportPlanProps> = {}): SupportPlan {
  const result = SupportPlan.create({
    id: 'plan-1',
    clientId: 'client-1',
    slug: 'plan-1',
    scope: 'single',
    planType: 'bundle',
    startDate: new Date('2026-08-20T00:00:00.000Z'),
    contractedHours: 192,
    planValueUf: 0,
    extraHourValueUf: 0.9,
    now: NOW,
    ...overrides,
  });
  if (result.isErr()) throw result.error;
  return result.value;
}

describe('SupportPlan — valor de la bolsa', () => {
  it('con el total de la bolsa lo guarda tal cual y deriva el valor hora', () => {
    const plan = createPlan({ bundleValueUf: 154 });

    expect(plan.bundleValueUf).toBe(154);
    expect(plan.planValueUf).toBe(0.8);
  });

  it('sin total (solo valor hora) el total sale de HH × valor hora', () => {
    const plan = createPlan({ contractedHours: 300, planValueUf: 0.35 });

    expect(plan.bundleValueUf).toBe(105);
    expect(plan.planValueUf).toBe(0.35);
  });

  it('fuera de bolsa no hay total', () => {
    const plan = createPlan({ planType: 'monthly', surplusPolicy: 'accumulate', planValueUf: 0.75, bundleValueUf: 154 });

    expect(plan.bundleValueUf).toBeNull();
    expect(plan.planValueUf).toBe(0.75);
  });

  it('al corregir el total recalcula el valor hora', () => {
    const plan = createPlan({ planValueUf: 154 });
    expect(plan.bundleValueUf).toBe(29568);

    plan.update({ bundleValueUf: 154, planValueUf: 154 }, NOW);

    expect(plan.bundleValueUf).toBe(154);
    expect(plan.planValueUf).toBe(0.8);
  });

  it('si solo cambian las HH conserva el total vendido y recalcula el valor hora', () => {
    const plan = createPlan({ bundleValueUf: 154 });

    plan.update({ contractedHours: 200 }, NOW);

    expect(plan.bundleValueUf).toBe(154);
    expect(plan.planValueUf).toBe(0.77);
  });

  it('si se pide un valor hora sin total, el total vuelve a salir de HH × valor hora', () => {
    const plan = createPlan({ bundleValueUf: 154 });

    plan.update({ planValueUf: 1 }, NOW);

    expect(plan.bundleValueUf).toBe(192);
    expect(plan.planValueUf).toBe(1);
  });

  it('al dejar de ser bolsa pierde el total', () => {
    const plan = createPlan({ bundleValueUf: 154 });

    plan.update({ planType: 'on_demand' }, NOW);

    expect(plan.bundleValueUf).toBeNull();
  });
});
