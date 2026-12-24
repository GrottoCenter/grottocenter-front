import { useEffect } from 'react';
import { Typography } from '@mui/material';

import { usePageTitle } from '@/hooks/usePageTitle';
import SearchResults from '@/components/appli/AdvancedSearch/SearchResults';
import { getStoredRowsPerPage } from '@/components/common/EntityTable';
import { useUserProperties, startAdvancedSearch } from '../../hooks';
import Layout from '../../components/common/Layouts/Fixed/FixedContent';
import AuthChecker from '../../components/appli/AuthChecker';
import Translate from '../../components/common/Translate';

const showContributionDate = columns =>
  columns.map(column =>
    column.field === 'dateInscription' ? { ...column, visible: true } : column
  );

const ContributionsPage = () => {
  const pageTitle = usePageTitle({ messageId: 'My contributions' });
  const userId = useUserProperties()?.id;

  useEffect(() => {
    if (!userId) return;
    startAdvancedSearch({
      entity: 'documents',
      filter: { creatorId: userId },
      size: getStoredRowsPerPage()
    });
  }, [userId]);

  return (
    <Layout
      title={pageTitle}
      content={
        <AuthChecker
          componentToDisplay={
            <>
              <Typography variant="h3" component="h2" gutterBottom>
                <Translate>Documents</Translate>
              </Typography>
              <SearchResults
                entityType="documents"
                entityColumnsModifier={showContributionDate}
                hideExport
              />
            </>
          }
        />
      }
    />
  );
};

export default ContributionsPage;
