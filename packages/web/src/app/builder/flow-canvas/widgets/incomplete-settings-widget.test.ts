// @vitest-environment jsdom
import {
  FlowActionType,
  FlowTriggerType,
  Step,
} from '@activepieces/shared';
import { describe, it, expect, vi } from 'vitest';

import { filterValidOrSkippedSteps } from './incomplete-settings-widget';

vi.mock('@xyflow/react', () => ({
  useReactFlow: vi.fn(() => ({
    fitView: vi.fn(),
  })),
  ReactFlow: vi.fn(),
  ReactFlowProvider: vi.fn(),
}));

vi.mock('i18next', () => ({
  t: (key: string, opts?: Record<string, unknown>) => {
    if (!opts) return key;
    return key.replace(/\{(\w+)\}/g, (_, k: string) =>
      String(opts[k] ?? `{${k}}`),
    );
  },
  initReactI18next: {
    type: '3rdParty',
    init: vi.fn(),
  },
}));

describe('filterValidOrSkippedSteps', () => {
  function makeStep(overrides: Partial<Step> & { name: string; displayName: string }): Step {
    return {
      name: overrides.name,
      displayName: overrides.displayName,
      type: FlowActionType.PIECE as never,
      valid: overrides.valid ?? true,
      lastUpdatedDate: '2025-01-01T00:00:00.000Z',
      settings: {},
      ...(overrides.skip !== undefined ? { skip: overrides.skip } : {}),
      ...overrides,
    } as Step;
  }

  function makeTrigger(overrides: Partial<Step> & { name: string; displayName: string }): Step {
    return {
      name: overrides.name,
      displayName: overrides.displayName,
      type: FlowTriggerType.EMPTY,
      valid: overrides.valid ?? true,
      lastUpdatedDate: '2025-01-01T00:00:00.000Z',
      settings: {},
      ...overrides,
    } as Step;
  }

  describe('valid step filtering', () => {
    it('should return false for a valid step (not included in invalid list)', () => {
      const step = makeStep({
        name: 'step_1',
        displayName: 'Valid Step',
        valid: true,
      });
      expect(filterValidOrSkippedSteps(step)).toBe(false);
    });

    it('should return true for an invalid step (included in invalid list)', () => {
      const step = makeStep({
        name: 'step_1',
        displayName: 'Invalid Step',
        valid: false,
      });
      expect(filterValidOrSkippedSteps(step)).toBe(true);
    });

    it('should return false for a valid trigger (not included in invalid list)', () => {
      const trigger = makeTrigger({
        name: 'trigger',
        displayName: 'Valid Trigger',
        valid: true,
      });
      expect(filterValidOrSkippedSteps(trigger)).toBe(false);
    });

    it('should return true for an invalid trigger (included in invalid list)', () => {
      const trigger = makeTrigger({
        name: 'trigger',
        displayName: 'Invalid Trigger',
        valid: false,
      });
      expect(filterValidOrSkippedSteps(trigger)).toBe(true);
    });
  });

  describe('skipped step filtering', () => {
    it('should return false for a skipped step even if invalid (not included in invalid list)', () => {
      const step = makeStep({
        name: 'step_1',
        displayName: 'Skipped Invalid Step',
        valid: false,
        skip: true,
      });
      expect(filterValidOrSkippedSteps(step)).toBe(false);
    });

    it('should return false for a skipped step that is valid', () => {
      const step = makeStep({
        name: 'step_1',
        displayName: 'Skipped Valid Step',
        valid: true,
        skip: true,
      });
      expect(filterValidOrSkippedSteps(step)).toBe(false);
    });

    it('should return false for an unskipped valid step', () => {
      const step = makeStep({
        name: 'step_1',
        displayName: 'Unskipped Valid Step',
        valid: true,
        skip: false,
      });
      expect(filterValidOrSkippedSteps(step)).toBe(false);
    });

    it('should return true for an unskipped invalid step', () => {
      const step = makeStep({
        name: 'step_1',
        displayName: 'Unskipped Invalid Step',
        valid: false,
        skip: false,
      });
      expect(filterValidOrSkippedSteps(step)).toBe(true);
    });
  });

  describe('combination tests', () => {
    it('should correctly filter a mix of valid, invalid, and skipped steps', () => {
      const steps: Step[] = [
        makeTrigger({ name: 'trigger', displayName: 'Trigger', valid: false }),
        makeStep({ name: 'step_1', displayName: 'Valid Step 1', valid: true }),
        makeStep({ name: 'step_2', displayName: 'Invalid Step 2', valid: false }),
        makeStep({ name: 'step_3', displayName: 'Skipped Invalid Step 3', valid: false, skip: true }),
        makeStep({ name: 'step_4', displayName: 'Skipped Valid Step 4', valid: true, skip: true }),
        makeStep({ name: 'step_5', displayName: 'Invalid Step 5', valid: false }),
      ];

      const filtered = steps.filter(filterValidOrSkippedSteps);
      const filteredNames = filtered.map((s) => s.name);

      expect(filteredNames).toHaveLength(3);
      expect(filteredNames).toContain('trigger');
      expect(filteredNames).toContain('step_2');
      expect(filteredNames).toContain('step_5');
      expect(filteredNames).not.toContain('step_1');
      expect(filteredNames).not.toContain('step_3');
      expect(filteredNames).not.toContain('step_4');
    });
  });
});
