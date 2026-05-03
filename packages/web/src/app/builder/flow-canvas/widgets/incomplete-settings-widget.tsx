import {
  FlowAction,
  FlowVersion,
  Step,
  flowStructureUtil,
} from '@activepieces/shared';
import { useReactFlow } from '@xyflow/react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { t } from 'i18next';
import React, { useMemo, useState } from 'react';

import { BuilderState } from '@/app/builder/builder-hooks';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';

import { flowCanvasUtils } from '../utils/flow-canvas-utils';

type IncompleteSettingsButtonProps = {
  flowVersion: FlowVersion;
  selectStepByName: BuilderState['selectStepByName'];
};

const IncompleteSettingsButton: React.FC<IncompleteSettingsButtonProps> = ({
  flowVersion,
  selectStepByName,
}) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const invalidSteps = useMemo(
    () =>
      flowStructureUtil
        .getAllSteps(flowVersion.trigger)
        .filter(filterValidOrSkippedSteps),
    [flowVersion],
  );
  const { fitView } = useReactFlow();

  const navigateToStep = (stepName: string) => {
    selectStepByName(stepName);
    fitView(flowCanvasUtils.createFocusStepInGraphParams(stepName));
    setDialogOpen(false);
  };

  return (
    <>
      {!flowVersion.valid && (
        <Button
          variant="ghost"
          className="h-[28px] hover:bg-amber-50 p-2 dark:hover:bg-amber-950 dark:bg-amber-950 bg-amber-50 border border-solid border-amber-500 hover:border-amber-700 dark:hover:border-amber-600  dark:border-amber-900 dark:text-amber-600 text-amber-700 hover:text-amber-700 dark:hover:text-amber-600   animate-fade"
          key={'complete-flow-button'}
          data-testid="incomplete-settings-button"
          onClick={(e) => {
            setDialogOpen(true);
            e.stopPropagation();
            e.preventDefault();
          }}
        >
          <AlertTriangle className="w-4 h-4 mr-1" />
          {t('incompleteSteps', { invalidSteps: invalidSteps.length })}
        </Button>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[500px]" data-testid="incomplete-steps-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              {t('Incomplete Steps')}
            </DialogTitle>
            <DialogDescription>
              {t(
                'The following steps have incomplete configurations. Please complete them before publishing the flow.',
              )}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[300px] pr-4">
            <div className="space-y-2">
              {invalidSteps.map((step, index) => (
                <Button
                  key={step.name}
                  variant="ghost"
                  className="w-full justify-start h-auto py-3 px-4 hover:bg-accent text-left"
                  data-testid={`incomplete-step-item-${step.name}`}
                  onClick={() => navigateToStep(step.name)}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex flex-col items-start">
                      <span className="font-medium text-foreground">
                        {step.displayName}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {t('Step')} {index + 1}: {step.name}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </Button>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
};

IncompleteSettingsButton.displayName = 'IncompleteSettingsButton';
export default IncompleteSettingsButton;
export function filterValidOrSkippedSteps(step: Step) {
  if ((step as FlowAction).skip) return false;
  return !step.valid;
}
