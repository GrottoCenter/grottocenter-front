import React, { Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import PageLoader from '../components/common/PageLoader';

const ApiDetail = React.lazy(() => import('../components/appli/ApiDetail'));

const ApiDoc = () => {
  usePageTitle({ messageId: 'API documentation' });
  const { version } = useParams();

  return (
    <Suspense fallback={<PageLoader />}>
      <ApiDetail version={Number.parseInt(version ?? 1, 10)} />
    </Suspense>
  );
};

ApiDoc.propTypes = {};

export default ApiDoc;
