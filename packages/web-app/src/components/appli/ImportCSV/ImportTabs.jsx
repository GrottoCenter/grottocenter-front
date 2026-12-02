import { useContext } from 'react';
import { styled } from '@mui/material/styles';
import { Tab, Tabs } from '@mui/material';
import Translate from '../../common/Translate';
import { ImportPageContentContext } from './Provider';
import { DOCUMENT, ENTRANCE, STEP_GENERAL } from './constants';
import { entranceIcon, bibliographyIcon } from '../../../assets/icons';

const TabIcon = styled('img')`
  height: 1.25rem;
  margin-right: 5px;
  vertical-align: middle;
  width: 1.25rem;
`;

const ImportTabs = () => {
  const { currentStep, selectedType, selectType } = useContext(
    ImportPageContentContext
  );
  const isTypeLocked = currentStep !== STEP_GENERAL;

  return (
    <Tabs
      variant="standard"
      value={selectedType}
      onChange={(_event, value) => selectType(value)}>
      <Tab
        label={
          <>
            <TabIcon src={entranceIcon} alt="Entry icon" />
            <Translate>Entrances</Translate>
          </>
        }
        disabled={isTypeLocked && selectedType === DOCUMENT}
      />
      <Tab
        label={
          <>
            <TabIcon src={bibliographyIcon} alt="Bibliography icon" />
            <Translate>Documents</Translate>
          </>
        }
        disabled={isTypeLocked && selectedType === ENTRANCE}
      />
    </Tabs>
  );
};
ImportTabs.propTypes = {};

export default ImportTabs;
