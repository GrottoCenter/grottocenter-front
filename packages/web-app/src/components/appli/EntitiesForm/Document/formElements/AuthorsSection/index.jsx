import { useContext } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import AuthorsSelect from '@/components/appli/AuthorsSelect';
import FieldHelperText from '@/components/common/Form/FieldHelperText';
import { requiresDocumentAuthor } from '@/utils/documentTypeHelpers';
import { DocumentFormContext } from '@/components/appli/EntitiesForm/Document/Provider';

const AuthorsSection = ({ ownWork = false, showHelp = true }) => {
  const { formatMessage } = useIntl();
  const {
    document: doc,
    invalidField,
    updateAttribute,
    allowEntityCreation
  } = useContext(DocumentFormContext);
  const handleChange = (authors, organizations) => {
    updateAttribute('authors', authors);
    updateAttribute('authorsOrganization', organizations);
  };

  return (
    <>
      {!ownWork && showHelp && (
        <FieldHelperText>
          {formatMessage({ id: 'entityCreation.authorsHelp' })}
        </FieldHelperText>
      )}
      <AuthorsSelect
        testId="document-authors"
        authors={doc.authors}
        organizations={doc.authorsOrganization}
        onChange={handleChange}
        allowCreation={allowEntityCreation}
        allowUnknown={!ownWork}
        showAddMe={!ownWork}
        required={requiresDocumentAuthor(doc.type)}
        errorMessage={
          invalidField === 'authors'
            ? formatMessage(
                { id: 'documentForm.checkField' },
                { field: formatMessage({ id: 'Authors' }) }
              )
            : undefined
        }
      />
    </>
  );
};
AuthorsSection.propTypes = {
  ownWork: PropTypes.bool,
  showHelp: PropTypes.bool
};

export default AuthorsSection;
