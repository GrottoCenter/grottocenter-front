import { getPracticeStatus } from '@/utils/entrancePractice';
import { usePerson } from './queries/usePerson';
import { useUpdateEntrancePractice } from './mutations/useUpdateEntrancePractice';

export const useEntrancePractice = ({
  entranceId,
  userId,
  isInline = false
}) => {
  const profile = usePerson(userId);
  const { updateStatus, savingIds } = useUpdateEntrancePractice(userId, {
    isInline
  });
  return {
    status: getPracticeStatus(profile.data, entranceId),
    isSaving: savingIds.includes(String(entranceId)),
    isProfileError: !profile.data && profile.isError && !profile.isFetching,
    retryProfile: profile.refetch,
    updateStatus
  };
};
