import Alert from '@/components/common/Alert';
import Translate from '@/components/common/Translate';

const ScienceIntegrationNotice = () => (
  <Alert
    severity="info"
    content={<Translate>Science data integration in progress.</Translate>}
  />
);

export default ScienceIntegrationNotice;
