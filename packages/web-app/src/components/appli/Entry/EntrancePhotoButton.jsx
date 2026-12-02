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
  const prefersCamera = useMediaQuery('(pointer: coarse)');
  const documentUrl = `/ui/entity/add/document?entranceId=${entranceId}&type=${DocumentTypes.IMAGE}`;
  const cameraLabel = formatMessage({ id: 'Take a photo' });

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
      {prefersCamera && (
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          data-testid="entrance-camera-input"
          onChange={handleFile}
        />
      )}
      <SectionCreateButton
        iconOnly
        to={prefersCamera ? undefined : documentUrl}
        onToggle={
          prefersCamera
            ? event => {
                event.stopPropagation();
                cameraInput.current?.click();
              }
            : undefined
        }
        label={prefersCamera ? cameraLabel : formatMessage({ id: 'Image' })}
        tooltip={
          prefersCamera ? cameraLabel : formatMessage({ id: 'Add an image' })
        }
        icon={
          prefersCamera ? (
            <AddAPhotoOutlined sx={{ transform: 'scaleX(-1)' }} />
          ) : (
            <AddPhotoAlternateOutlined />
          )
        }
        testId="entrance-add-photo"
      />
    </>
  );
};

EntrancePhotoButton.propTypes = {
  entranceId: PropTypes.number.isRequired
};

export default EntrancePhotoButton;
