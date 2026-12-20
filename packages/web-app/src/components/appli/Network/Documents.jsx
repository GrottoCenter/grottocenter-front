import { useIntl } from 'react-intl';
import EntityDocuments from '@/components/appli/EntityDocuments';
import { useDocumentViewers } from '@/components/appli/EntityDocuments/useDocumentViewers';
import { useCaveDocumentLinks } from '@/hooks/mutations/useCaveDocumentLinks';
import { CavePropTypes } from '@/types/cave.type';

const Documents = ({ cave }) => {
  const { formatMessage } = useIntl();
  const { openGallery, openTopography, viewers } = useDocumentViewers();
  const { link, unlink } = useCaveDocumentLinks(cave);
  return (
    <>
      <EntityDocuments
        entityType="network"
        documents={cave.documents ?? []}
        emptyMessage={formatMessage({
          id: 'There is currently no document for this network.'
        })}
        isEditAllowed={!cave.isDeleted}
        onLink={link.mutateAsync}
        onUnlink={unlink.mutate}
        onMediaClick={openGallery}
        onExplore={openTopography}
      />
      {viewers}
    </>
  );
};
Documents.propTypes = { cave: CavePropTypes.isRequired };
export default Documents;
