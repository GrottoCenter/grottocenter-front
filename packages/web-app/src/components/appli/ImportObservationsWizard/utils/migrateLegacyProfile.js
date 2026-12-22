import { apiGet } from '@/api/client';
import { getCaveUrl } from '@/conf/apiRoutes';
import { caveTarget, targetParams } from '@/components/appli/Point/association';

// Temporary compatibility for saved profiles predating API #2158.
// Remove this adapter and its UploadStep call once those files have been re-exported.
export const migrateLegacyProfile = async profile => {
  const source = profile?.newPoint ?? profile;
  if (!source || typeof source !== 'object' || !('caveId' in source))
    return profile;
  const { caveId, ...rest } = source;
  if ('entranceId' in rest || 'networkId' in rest)
    throw new Error('Mixed location formats');
  if (caveId != null && profile.pointId == null) {
    if (!Number.isSafeInteger(caveId) || caveId <= 0)
      throw new Error('Invalid cave ID');
    const cave = await apiGet(getCaveUrl + caveId);
    const target = cave.id === caveId && caveTarget(cave);
    if (!target) throw new Error('Unknown cave');
    Object.assign(rest, targetParams(target));
  }
  return profile.newPoint ? { ...profile, newPoint: rest } : rest;
};
