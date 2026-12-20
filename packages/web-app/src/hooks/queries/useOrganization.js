import { useQuery } from '@tanstack/react-query';

import { getOrganizationUrl } from '../../conf/apiRoutes';
import { apiGet } from '../../api/client';
import { organizationKeys } from '../../api/queryKeys';
import { STALE } from '../../conf/queryClient';

export const organizationQueryOptions = (
  organizationId,
  { staleTime = STALE.STANDARD } = {}
) => ({
  queryKey: organizationKeys.detail(organizationId),
  queryFn: () => apiGet(`${getOrganizationUrl}${organizationId}`),
  enabled: Boolean(organizationId),
  staleTime
});

export const useOrganization = (organizationId, options) =>
  useQuery(organizationQueryOptions(organizationId, options));

export default useOrganization;
