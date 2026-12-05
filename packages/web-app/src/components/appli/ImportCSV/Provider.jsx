import { createContext, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useImportCsvSession } from '@/hooks/useImportCsvSession';
import { ENTRANCE, STEP_GENERAL } from './constants';

export const ImportPageContentContext = createContext(null);

const Provider = ({ children }) => {
  const [selectedType, setSelectedType] = useState(ENTRANCE);
  const [currentStep, updateCurrentStep] = useState(STEP_GENERAL);
  const [fileSelection, setFileSelection] = useState(null);
  const importSession = useImportCsvSession();
  const { reset } = importSession;

  const contextValue = useMemo(() => {
    const updateFileSelection = selection => {
      setFileSelection(selection);
      if (!selection) reset();
    };
    const resetContext = () => {
      updateFileSelection(null);
      updateCurrentStep(STEP_GENERAL);
    };
    const selectType = type => {
      resetContext();
      setSelectedType(type);
    };
    return {
      currentStep,
      fileSelection,
      importSession,
      resetContext,
      selectedType,
      selectType,
      updateCurrentStep,
      updateFileSelection
    };
  }, [currentStep, fileSelection, importSession, reset, selectedType]);

  return (
    <ImportPageContentContext.Provider value={contextValue}>
      {children}
    </ImportPageContentContext.Provider>
  );
};

Provider.propTypes = { children: PropTypes.node.isRequired };

export default Provider;
