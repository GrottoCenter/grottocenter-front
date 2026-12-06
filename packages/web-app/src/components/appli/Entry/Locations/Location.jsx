import { useState } from 'react';
import PropTypes from 'prop-types';
import ContributionItem from '@/components/appli/Contributions/ContributionItem';
import ActionButtons from '../ActionButtons';
import SectionTitle from '../SectionTitle';
import { LocationPropTypes } from '../../../../types/entrance.type';
import CreateLocationForm from '../../EntitiesForm/Location';
import {
  useUpdateLocation,
  useDeleteLocation,
  useRestoreLocation,
  usePermissions
} from '../../../../hooks';
import Contribution from '../../../common/Contribution/Contribution';

const Location = ({
  location,
  entranceId,
  isEditAllowed,
  isMoving,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast
}) => {
  const permissions = usePermissions();
  const updateMutation = useUpdateLocation();
  const deleteMutation = useDeleteLocation();
  const restoreMutation = useRestoreLocation();
  const [isUpdateFormVisible, setIsUpdateFormVisible] = useState(false);

  const onSubmitForm = data => {
    updateMutation.mutate({
      id: data.id,
      title: data.title,
      body: data.body,
      language: data.language
    });
    setIsUpdateFormVisible(false);
  };

  const onDeletePress = isPermanent =>
    deleteMutation.mutateAsync({ id: location.id, isPermanent });
  const onRestorePress = () => {
    restoreMutation.mutate({ id: location.id });
  };

  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;

  return (
    <ContributionItem
      actions={
        <ActionButtons
          isLoading={isActionLoading}
          isUpdating={isUpdateFormVisible}
          setIsUpdating={setIsUpdateFormVisible}
          isDeleted={location.isDeleted}
          canEdit={isEditAllowed && permissions.isAuth}
          canDelete={
            isEditAllowed &&
            permissions.isAuth &&
            (permissions.isModerator || permissions.isAdmin)
          }
          canPermanentlyDelete={
            isEditAllowed && permissions.isAuth && permissions.isAdmin
          }
          deleteError={deleteMutation.error}
          restoreError={restoreMutation.error}
          onDeleteReset={deleteMutation.reset}
          entityName={location.title}
          snapshotProps={{
            id: location.id,
            type: 'locations',
            parentId: entranceId,
            parentType: 'entrances'
          }}
          onDeletePress={onDeletePress}
          onRestorePress={onRestorePress}
          {...(isEditAllowed && permissions.isAuth && !location.isDeleted
            ? {
                onMoveUp,
                onMoveDown,
                isFirst,
                isLast,
                isMoveLoading: isMoving
              }
            : {})}
        />
      }
      form={
        isUpdateFormVisible && permissions.isAuth ? (
          <CreateLocationForm
            closeForm={() => setIsUpdateFormVisible(false)}
            isNewLocation={false}
            onSubmit={onSubmitForm}
            values={location}
          />
        ) : null
      }
      title={
        <SectionTitle
          title={location.title}
          anchorId={`location-${location.id}`}
          isDeleted={location.isDeleted}
        />
      }>
      <Contribution
        markdownHeadingLevel={location.title ? 5 : 3}
        author={location.author}
        reviewer={location.reviewer}
        body={location.body}
        dateInscription={location.dateInscription}
        dateReviewed={location.dateReviewed}
        language={location.language}
        isDeleted={location.isDeleted}
      />
    </ContributionItem>
  );
};

Location.propTypes = {
  location: LocationPropTypes,
  entranceId: PropTypes.number,
  isEditAllowed: PropTypes.bool,
  isMoving: PropTypes.bool,
  onMoveUp: PropTypes.func,
  onMoveDown: PropTypes.func,
  isFirst: PropTypes.bool,
  isLast: PropTypes.bool
};

export default Location;
