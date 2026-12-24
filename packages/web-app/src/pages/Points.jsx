import { usePageTitle } from '@/hooks/usePageTitle';
import PointsSearch from '@/components/appli/Point/PointsSearch';
import CustomIcon from '@/components/common/CustomIcon';
import Layout from '@/components/common/Layouts/Fixed/FixedContent';
import NewEntityButton from '@/components/common/NewEntityButton';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';

const Points = () => {
  const title = usePageTitle({ messageId: 'Points' });

  return (
    <Layout
      title={title}
      icon={<CustomIcon type="point" />}
      action={
        <NewEntityButton
          to="/ui/entity/add/point"
          icon={<EntityIcon iconType="point" size={20} />}
        />
      }
      content={<PointsSearch />}
    />
  );
};

export default Points;
