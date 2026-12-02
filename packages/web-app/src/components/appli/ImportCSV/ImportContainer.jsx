import { useContext } from 'react';
import { Box, Button, Divider, LinearProgress } from '@mui/material';
import { styled } from '@mui/material/styles';
import PublishIcon from '@mui/icons-material/Publish';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';

import WizardProgress from '@/components/common/Form/WizardProgress';

import ImportTabs from './ImportTabs';
import Provider, { ImportPageContentContext } from './Provider';
import Step1 from './ImportSteps/Step1';
import Step2 from './ImportSteps/Step2';
import Step3 from './ImportSteps/Step3';
import Step4 from './ImportSteps/Step4';
import Step5 from './ImportSteps/Step5';
import FixedContent from '../../common/Layouts/Fixed/FixedContent';
import Translate from '../../common/Translate';
import {
  DOCUMENT,
  STEP_GENERAL,
  STEP_FILE,
  STEP_REVIEW,
  STEP_CONFIRM,
  STEP_IMPORT
} from './constants';

const StyledLinearProgress = styled(LinearProgress, {
  shouldForwardProp: prop => !prop.startsWith('$')
})(({ $isLoading }) => ({
  visibility: $isLoading ? 'visible' : 'hidden'
}));

const StyledDivider = styled(Divider)`
  margin: ${({ theme }) => theme.spacing(2)};
`;

const progressSteps = [
  {
    id: STEP_GENERAL,
    Component: Step1,
    label: <Translate>General Information</Translate>
  },
  { id: STEP_FILE, Component: Step2, label: <Translate>File input</Translate> },
  { id: STEP_REVIEW, Component: Step3, label: <Translate>Review</Translate> },
  {
    id: STEP_CONFIRM,
    Component: Step4,
    label: <Translate>Confirm or Rollback</Translate>
  },
  { id: STEP_IMPORT, Component: Step5, label: <Translate>Import</Translate> }
];

const ImportContainer = () => {
  const {
    currentStep: currentFormStep,
    updateCurrentStep,
    selectedType,
    fileSelection,
    importSession
  } = useContext(ImportPageContentContext);
  const { isLoading, isImporting } = importSession;
  const title =
    selectedType === DOCUMENT ? 'Documents import' : 'Entrances import';
  const isNextStepDisabled =
    currentFormStep === STEP_FILE && !fileSelection?.rows.length;

  // Steps 1–3 navigate with the generic Next; the Confirm step (4) moves
  // forward only through its own "Import" button (which advances to step 5
  // once the submission is accepted), and the Import/result step (5) is
  // terminal — no Back (it must not re-run the dry-run or undo an import) and
  // no Next. The result step offers its own "New import" reset instead.
  const showNextButton = currentFormStep < STEP_CONFIRM;
  const showBackButton =
    currentFormStep !== STEP_GENERAL && currentFormStep !== STEP_IMPORT;
  const activeStep = progressSteps.findIndex(
    step => step.id === currentFormStep
  );

  const ActiveStep = progressSteps[activeStep]?.Component;

  return (
    <FixedContent
      title={<Translate>{title}</Translate>}
      icon={<PublishIcon fontSize="large" color="secondary" />}
      content={
        <>
          <ImportTabs />
          <StyledLinearProgress $isLoading={isLoading} />
          <div style={isLoading ? { opacity: '0.6' } : {}}>
            <WizardProgress activeStep={activeStep} steps={progressSteps} />
            {(showBackButton || showNextButton) && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                  mt: 1,
                  width: '100%'
                }}>
                {showBackButton && (
                  <Button
                    disabled={isImporting}
                    onClick={() => updateCurrentStep(step => step - 1)}
                    variant="outlined"
                    color="primary"
                    startIcon={<NavigateBeforeIcon />}>
                    <Translate>Back</Translate>
                  </Button>
                )}
                {showNextButton && (
                  <Button
                    disabled={isNextStepDisabled}
                    onClick={() => updateCurrentStep(step => step + 1)}
                    variant="contained"
                    color="primary"
                    endIcon={<NavigateNextIcon />}
                    sx={{ ml: 'auto' }}>
                    <Translate>Next</Translate>
                  </Button>
                )}
              </Box>
            )}
            <StyledDivider />
            {ActiveStep && <ActiveStep />}
          </div>
        </>
      }
    />
  );
};
const HydratedImportContainer = () => (
  <Provider>
    <ImportContainer />
  </Provider>
);

HydratedImportContainer.propTypes = {};

export default HydratedImportContainer;
