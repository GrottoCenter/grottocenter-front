import { Information } from './utils';
import idNameType from '../../../../../../types/idName.type';

export const NetworkPopup = ({ network }) => (
  <Information
    isTitle
    entityId={network.id}
    value={network.name}
    url={`/ui/caves/${network.id}`}
  />
);

NetworkPopup.propTypes = {
  network: idNameType.isRequired
};

export default NetworkPopup;
