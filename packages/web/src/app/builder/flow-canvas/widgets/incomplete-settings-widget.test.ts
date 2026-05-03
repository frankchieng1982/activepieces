// @vitest-environment jsdom
import {
  FlowActionType,
  FlowTriggerType,
  FlowVersion,
  FlowVersionState,
  Step,
  flowStructureUtil,
} from '@activepieces/shared';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

import IncompleteSettingsButton, { filterValidOrSkippedSteps } from './incomplete-settings-widget';
import { flowCanvasUtils } from '../utils/flow-canvas-utils';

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
    if (key === 'incompleteSteps' && opts.invalidSteps !== undefined) {
      return `Complete ${opts.invalidSteps} steps`;
    }
    return key.replace(/\{(\w+)\}/g, (_, k: string) =>
      String(opts[k] ?? `{${k}}`),
    );
  },
  initReactI18next: {
    type: '3rdParty',
    init: vi.fn(),
  },
}));

vi.mock('lucide-react', () => ({
  AlertTriangle: () => React.createElement('svg', { 'data-testid': 'alert-triangle-icon' }),
  ArrowRight: () => React.createElement('svg', { 'data-testid': 'arrow-right-icon' }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, 'data-testid': testId, className }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    'data-testid'?: string;
    className?: string;
  }) => React.createElement(
    'button',
    { onClick, disabled, 'data-testid': testId, className },
    children
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'dialog-wrapper' }, children) : null,
  DialogContent: ({ children, 'data-testid': testId }: {
    children: React.ReactNode;
    'data-testid'?: string;
  }) => React.createElement('div', { 'data-testid': testId }, children),
  DialogHeader: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'dialog-header' }, children),
  DialogTitle: ({ children }: { children: React.ReactNode }) =>
    React.createElement('h2', {}, children),
  DialogDescription: ({ children }: { children: React.ReactNode }) =>
    React.createElement('p', {}, children),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, className }: { children: React.ReactNode; className?: string }) =>
    React.createElement('div', { className, 'data-testid': 'scroll-area' }, children),
}));

vi.mock('../utils/flow-canvas-utils', () => ({
  flowCanvasUtils: {
    createFocusStepInGraphParams: vi.fn((stepName: string) => ({
      nodes: [{ id: stepName }],
      duration: 1000,
      maxZoom: 1.25,
      minZoom: 1.25,
    })),
  },
}));

describe('IncompleteSettingsButton Component', () => {
  const mockSelectStepByName = vi.fn();
  const mockFitView = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    const { useReactFlow } = await import('@xyflow/react');
    vi.mocked(useReactFlow).mockReturnValue({ fitView: mockFitView });
  });

  function makeTrigger(overrides: Partial<Step> & { name: string; displayName: string }): Step {
    return {
      name: overrides.name,
      displayName: overrides.displayName,
      type: FlowTriggerType.EMPTY,
      valid: overrides.valid ?? true,
      lastUpdatedDate: '2025-01-01T00:00:00.000Z',
      settings: {},
      nextAction: overrides.nextAction,
      ...overrides,
    } as Step;
  }

  function makeAction(overrides: Partial<Step> & { name: string; displayName: string }): Step {
    return {
      name: overrides.name,
      displayName: overrides.displayName,
      type: FlowActionType.PIECE as never,
      valid: overrides.valid ?? true,
      lastUpdatedDate: '2025-01-01T00:00:00.000Z',
      settings: {},
      nextAction: overrides.nextAction,
      ...(overrides.skip !== undefined ? { skip: overrides.skip } : {}),
      ...overrides,
    } as Step;
  }

  function makeFlowVersion(overrides: {
    valid: boolean;
    trigger: Step;
  }): FlowVersion {
    return {
      id: 'flow-version-1',
      created: '2025-01-01T00:00:00.000Z',
      updated: '2025-01-01T00:00:00.000Z',
      flowId: 'flow-1',
      displayName: 'Test Flow',
      trigger: overrides.trigger,
      updatedBy: 'user-1',
      valid: overrides.valid,
      schemaVersion: '20',
      agentIds: [],
      state: FlowVersionState.DRAFT,
      connectionIds: [],
      backupFiles: null,
      notes: [],
    };
  }

  describe('Button visibility based on flowVersion.valid', () => {
    it('should show the button when flowVersion.valid = false', () => {
      const invalidTrigger = makeTrigger({
        name: 'trigger',
        displayName: 'Invalid Trigger',
        valid: false,
      });
      const flowVersion = makeFlowVersion({
        valid: false,
        trigger: invalidTrigger,
      });

      render(
        React.createElement(IncompleteSettingsButton, {
          flowVersion,
          selectStepByName: mockSelectStepByName,
        })
      );

      expect(screen.getByTestId('incomplete-settings-button')).toBeInTheDocument();
    });

    it('should NOT show the button when flowVersion.valid = true', () => {
      const validTrigger = makeTrigger({
        name: 'trigger',
        displayName: 'Valid Trigger',
        valid: true,
      });
      const flowVersion = makeFlowVersion({
        valid: true,
        trigger: validTrigger,
      });

      render(
        React.createElement(IncompleteSettingsButton, {
          flowVersion,
          selectStepByName: mockSelectStepByName,
        })
      );

      expect(screen.queryByTestId('incomplete-settings-button')).not.toBeInTheDocument();
    });
  });

  describe('Dialog interaction', () => {
    it('should show dialog with invalid steps when clicking the button', () => {
      const invalidStep = makeAction({
        name: 'step_1',
        displayName: 'Invalid Step',
        valid: false,
      });
      const trigger = makeTrigger({
        name: 'trigger',
        displayName: 'Valid Trigger',
        valid: true,
        nextAction: invalidStep,
      });
      const flowVersion = makeFlowVersion({
        valid: false,
        trigger,
      });

      render(
        React.createElement(IncompleteSettingsButton, {
          flowVersion,
          selectStepByName: mockSelectStepByName,
        })
      );

      const button = screen.getByTestId('incomplete-settings-button');
      fireEvent.click(button);

      expect(screen.getByTestId('incomplete-steps-dialog')).toBeInTheDocument();
      expect(screen.getByTestId('incomplete-step-item-step_1')).toBeInTheDocument();
    });

    it('should call selectStepByName and fitView when clicking a step item, then close dialog', () => {
      const invalidStep1 = makeAction({
        name: 'step_1',
        displayName: 'Invalid Step 1',
        valid: false,
      });
      const invalidStep2 = makeAction({
        name: 'step_2',
        displayName: 'Invalid Step 2',
        valid: false,
      });
      const trigger = makeTrigger({
        name: 'trigger',
        displayName: 'Valid Trigger',
        valid: true,
        nextAction: { ...invalidStep1, nextAction: invalidStep2 } as Step,
      });
      const flowVersion = makeFlowVersion({
        valid: false,
        trigger,
      });

      render(
        React.createElement(IncompleteSettingsButton, {
          flowVersion,
          selectStepByName: mockSelectStepByName,
        })
      );

      const button = screen.getByTestId('incomplete-settings-button');
      fireEvent.click(button);

      expect(screen.getByTestId('incomplete-step-item-step_2')).toBeInTheDocument();

      const stepButton = screen.getByTestId('incomplete-step-item-step_2');
      fireEvent.click(stepButton);

      expect(mockSelectStepByName).toHaveBeenCalledWith('step_2');
      expect(mockFitView).toHaveBeenCalledWith({
        nodes: [{ id: 'step_2' }],
        duration: 1000,
        maxZoom: 1.25,
        minZoom: 1.25,
      });

      expect(screen.queryByTestId('incomplete-steps-dialog')).not.toBeInTheDocument();
    });
  });

  describe('Skipped steps filtering', () => {
    it('should NOT include skip=true steps in the dialog list', () => {
      const skippedInvalidStep = makeAction({
        name: 'step_skipped',
        displayName: 'Skipped Invalid Step',
        valid: false,
        skip: true,
      });
      const invalidStep = makeAction({
        name: 'step_invalid',
        displayName: 'Invalid Step',
        valid: false,
      });
      const trigger = makeTrigger({
        name: 'trigger',
        displayName: 'Trigger',
        valid: false,
        nextAction: { ...skippedInvalidStep, nextAction: invalidStep } as Step,
      });
      const flowVersion = makeFlowVersion({
        valid: false,
        trigger,
      });

      render(
        React.createElement(IncompleteSettingsButton, {
          flowVersion,
          selectStepByName: mockSelectStepByName,
        })
      );

      const button = screen.getByTestId('incomplete-settings-button');
      fireEvent.click(button);

      expect(screen.getByTestId('incomplete-step-item-trigger')).toBeInTheDocument();
      expect(screen.getByTestId('incomplete-step-item-step_invalid')).toBeInTheDocument();
      expect(screen.queryByTestId('incomplete-step-item-step_skipped')).not.toBeInTheDocument();
    });
  });

  describe('Dialog content details', () => {
    it('should display correct step count in button text', () => {
      const invalidStep1 = makeAction({
        name: 'step_1',
        displayName: 'Invalid Step 1',
        valid: false,
      });
      const invalidStep2 = makeAction({
        name: 'step_2',
        displayName: 'Invalid Step 2',
        valid: false,
      });
      const trigger = makeTrigger({
        name: 'trigger',
        displayName: 'Trigger',
        valid: false,
        nextAction: { ...invalidStep1, nextAction: invalidStep2 } as Step,
      });
      const flowVersion = makeFlowVersion({
        valid: false,
        trigger,
      });

      render(
        React.createElement(IncompleteSettingsButton, {
          flowVersion,
          selectStepByName: mockSelectStepByName,
        })
      );

      const button = screen.getByTestId('incomplete-settings-button');
      expect(button).toHaveTextContent('Complete 3 steps');
    });
  });
});

describe('filterValidOrSkippedSteps helper', () => {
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
