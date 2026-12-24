import { useContext, useEffect, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { useLocation, useSearchParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import Layout from '@/components/common/Layouts/Fixed/FixedContent';
import { DocumentSubmission } from '@/components/appli/EntitiesForm/Document';
import DocumentFormProvider, {
  DocumentFormContext
} from '@/components/appli/EntitiesForm/Document/Provider';
import { useUserProperties } from '@/hooks/useUserProperties';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import {
  clearPendingEntrancePhoto,
  getPendingEntrancePhoto
} from '@/utils/pendingEntrancePhoto';
import { EntityIcon } from './entityConfig';

const DocumentCreationPage = () => {
  const { formatMessage } = useIntl();
  const { document } = useContext(DocumentFormContext);
  let title = formatMessage({ id: 'Add a document' });
  if (document.parent?.title) {
    if (document.type === DocumentTypes.ARTICLE) {
      title = formatMessage(
        { id: 'Add an article to {title}' },
        { title: document.parent.title }
      );
    } else if (document.type === DocumentTypes.ISSUE) {
      title = formatMessage(
        { id: 'Add an issue to {title}' },
        { title: document.parent.title }
      );
    }
  }

  return (
    <Layout
      icon={<EntityIcon iconType="bibliography" />}
      title={title}
      content={<DocumentSubmission />}
    />
  );
};

const DocumentCreationForm = () => {
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const { id, nickname } = useUserProperties();
  const type = searchParams.get('type');
  const parentId = Number(searchParams.get('parentId'));
  const entranceId = Number(searchParams.get('entranceId'));
  const photoToken = state?.entrancePhotoToken;
  const [photo] = useState(() =>
    getPendingEntrancePhoto(photoToken, entranceId)
  );
  const creationContext = useMemo(() => {
    if (type === DocumentTypes.IMAGE) {
      return {
        type,
        ...(photo && { photo, photoAuthor: id ? { id, nickname } : null })
      };
    }

    return [DocumentTypes.ARTICLE, DocumentTypes.ISSUE].includes(type) &&
      Number.isSafeInteger(parentId) &&
      parentId > 0
      ? { type, parent: { id: parentId } }
      : null;
  }, [type, parentId, photo, id, nickname]);

  useEffect(() => {
    clearPendingEntrancePhoto(photoToken);
  }, [photoToken]);

  return (
    <DocumentFormProvider creationContext={creationContext}>
      <DocumentCreationPage />
    </DocumentFormProvider>
  );
};

const AddDocument = () => {
  usePageTitle({ messageId: 'New document' });
  const { key } = useLocation();
  return <DocumentCreationForm key={key} />;
};

export default AddDocument;
