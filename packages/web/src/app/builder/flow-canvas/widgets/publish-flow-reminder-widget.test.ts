// @vitest-environment jsdom
import { FlowVersion, FlowVersionState, PopulatedFlow } from '@activepieces/shared';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { PublishFlowReminderWidget } from './publish-flow-reminder-widget';

vi.mock('@/app/builder/builder-hooks', () => ({
  useBuilderStateContext: vi.fn((selector) => selector({
    saving: false,
    isPublishing: false,
    setIsPublishing: vi.fn(),
    flowVersion: {
      id: 'fv-1',
      created: '2025-01-01',
      updated: '2025-01-01',
      flowId: 'f-1',
      displayName: 'Test Flow',
      trigger: {
        name: 'trigger',
        displayName: 'Trigger',
        type: 'EMPTY' as never,
        valid: true,
        lastUpdatedDate: '2025-01-01',
        settings: {},
      },
      updatedBy: 'u-1',
      valid: true,
      schemaVersion: '20',
      agentIds: [],
      state: FlowVersionState.DRAFT,
      connectionIds: [],
      backupFiles: null,
      notes: [],
    },
    flow: {
      id: 'f-1',
      created: '2025-01-01',
      updated: '2025-01-01',
      projectId: 'p-1',
      folderId: null,
      status: 'DISABLED',
      publishedVersionId: null,
      metadata: null,
      operationStatus: 'IDLE',
      templateId: null,
      version: {} as FlowVersion,
    } as PopulatedFlow,
    setFlow: vi.fn(),
    setVersion: vi.fn(),
    setRightSidebar: vi.fn(),
    run: null,
  })),
  BuilderStateContext: {
    Provider: ({ children }: { children: React.ReactNode }) => React.createElement(React.Fragment, null, children),
  },
}));

vi.mock('@tanstack/react-query', () => ({
  useMutation: vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
  })),
}));

vi.mock('@/hooks/authorization-hooks', () => ({
  useAuthorization: vi.fn(() => ({
    checkAccess: vi.fn(() => true),
  })),
}));

vi.mock('@/features/flows', () => ({
  flowHooks: {
    useChangeFlowStatus: vi.fn(() => ({
      mutateAsync: vi.fn(),
    })),
    useOverWriteDraftWithVersion: vi.fn(() => ({
      mutateAsync: vi.fn(),
    })),
  },
}));

vi.mock('i18next', () => ({
  t: (key: string) => key,
  initReactI18next: {
    type: '3rdParty',
    init: vi.fn(),
  },
}));

vi.mock('lucide-react', () => ({
  Info: () => React.createElement('svg', { 'data-testid': 'info-icon' }),
}));

vi.mock('@/components/custom/spinner', () => ({
  LoadingSpinner: ({ className }: { className?: string }) =>
    React.createElement('div', { className, 'data-testid': 'loading-spinner' }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, 'data-testid': testId, className, size, variant, loading }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    'data-testid'?: string;
    className?: string;
    size?: string;
    variant?: string;
    loading?: boolean;
  }) => React.createElement(
    'button',
    { onClick, disabled, 'data-testid': testId, className, size, variant, loading },
    children
  ),
}));

vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
  TooltipTrigger: ({ children, asChild }: { children: React.ReactNode; asChild?: boolean }) =>
    React.createElement(React.Fragment, null, children),
  TooltipContent: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}));

vi.mock('./large-widget-wrapper', () => ({
  default: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'large-widget-wrapper' }, children),
}));

describe('PublishFlowReminderWidget', () => {
  const mockSelector = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockSelector.mockReset();
  });

  function mockBuilderState(overrides: {
    isValid: boolean;
    flowVersion?: Partial<FlowVersion>;
    isSaving?: boolean;
    isPublishing?: boolean;
    run?: null;
  }) {
    const { useBuilderStateContext } = require('@/app/builder/builder-hooks');
    vi.mocked(useBuilderStateContext).mockImplementation((selector) => selector({
      saving: overrides.isSaving ?? false,
      isPublishing: overrides.isPublishing ?? false,
      setIsPublishing: vi.fn(),
      flowVersion: {
        id: 'fv-1',
        created: '2025-01-01',
        updated: '2025-01-01',
        flowId: 'f-1',
        displayName: 'Test Flow',
        trigger: {
          name: 'trigger',
          displayName: 'Trigger',
          type: 'EMPTY' as never,
          valid: overrides.isValid,
          lastUpdatedDate: '2025-01-01',
          settings: {},
        },
        updatedBy: 'u-1',
        valid: overrides.isValid,
        schemaVersion: '20',
        agentIds: [],
        state: FlowVersionState.DRAFT,
        connectionIds: [],
        backupFiles: null,
        notes: [],
        ...overrides.flowVersion,
      },
      flow: {
        id: 'f-1',
        created: '2025-01-01',
        updated: '2025-01-01',
        projectId: 'p-1',
        folderId: null,
        status: 'DISABLED',
        publishedVersionId: null,
        metadata: null,
        operationStatus: 'IDLE',
        templateId: null,
        version: {} as FlowVersion,
      } as PopulatedFlow,
      setFlow: vi.fn(),
      setVersion: vi.fn(),
      setRightSidebar: vi.fn(),
      run: overrides.run ?? null,
    }));
  }

  describe('Publish button disabled state', () => {
    it('should have Publish button disabled when flow is invalid (flowVersion.valid = false)', () => {
      mockBuilderState({ isValid: false });

      render(React.createElement(PublishFlowReminderWidget));

      const publishButton = screen.getByTestId('publish-button');
      expect(publishButton).toBeInTheDocument();
      expect(publishButton).toHaveAttribute('disabled');
    });

    it('should have Publish button enabled when flow is valid (flowVersion.valid = true)', () => {
      mockBuilderState({ isValid: true });

      render(React.createElement(PublishFlowReminderWidget));

      const publishButton = screen.getByTestId('publish-button');
      expect(publishButton).toBeInTheDocument();
      expect(publishButton).not.toHaveAttribute('disabled');
    });
  });
});
