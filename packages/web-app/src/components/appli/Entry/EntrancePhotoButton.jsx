import { useRef } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useNavigate } from 'react-router-dom';
import { useMediaQuery } from '@mui/material';
import {
  AddAPhotoOutlined,
  AddPhotoAlternateOutlined
} from '@mui/icons-material';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { validateAndBuildFileEntries } from '@/components/appli/EntitiesForm/Document/formElements/AddFileForm/FileHelpers';
import { useNotification } from '@/hooks/useNotification';
import {
  DocumentTypes,
  getDocumentTypeRules
} from '@/utils/documentTypeHelpers';
import { stageEntrancePhoto } from '@/utils/pendingEntrancePhoto';

const EntrancePhotoButton = ({ entranceId }) => {
  const { formatMessage } = useIntl();
  const navigate = useNavigate();
  const { onError } = useNotification();
  const cameraInput = useRef(null);
  const hasCoarsePointer = useMediaQuery('(pointer: coarse)');
  const documentUrl = `/ui/entity/add/document?entranceId=${entranceId}&type=${DocumentTypes.IMAGE}`;
  const uploadLabel = formatMessage({ id: 'Add an image' });

  const handleFile = event => {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = '';
    if (!file) return;

    const { entries, errors } = validateAndBuildFileEntries(
      [file],
      [],
      formatMessage,
      getDocumentTypeRules(DocumentTypes.IMAGE).accept.extensions
    );
    if (errors.length > 0) {
      onError(errors[0]);
      return;
    }

    navigate(documentUrl, {
      state: { entrancePhotoToken: stageEntrancePhoto(entranceId, entries[0]) }
    });
  };

  return (
    <>
      {hasCoarsePointer && (
        <>
          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            data-testid="entrance-camera-input"
            onChange={handleFile}
          />
          <SectionCreateButton
            iconOnly
            onToggle={event => {
              event.stopPropagation();
              cameraInput.current?.click();
            }}
            label={formatMessage({ id: 'Take a photo' })}
            icon={<AddAPhotoOutlined sx={{ transform: 'scaleX(-1)' }} />}
            testId="entrance-add-photo"
          />
        </>
      )}
      <SectionCreateButton
        iconOnly
        to={documentUrl}
        label={hasCoarsePointer ? uploadLabel : formatMessage({ id: 'Image' })}
        tooltip={uploadLabel}
        icon={<AddPhotoAlternateOutlined />}
        testId={
          hasCoarsePointer ? 'entrance-upload-photo' : 'entrance-add-photo'
        }
      />
    </>
  );
};

EntrancePhotoButton.propTypes = {
  entranceId: PropTypes.number.isRequired
};

export default EntrancePhotoButton;
