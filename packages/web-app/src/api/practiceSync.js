import { getCacheSuffix } from '@/utils/publicUrl';
import { entranceKeys, personKeys } from './queryKeys';

const channelName = `grottocenter-practice${getCacheSuffix()}`;
const channels = new WeakMap();

// Each tab refetches with its own credentials. Never broadcast profile data
// or coordinates, which may depend on the viewer's permissions.
export const observePracticeChanges = client => {
  if (typeof BroadcastChannel === 'undefined') return undefined;
  const channel = new BroadcastChannel(channelName);
  channels.set(client, channel);
  channel.onmessage = ({ data }) => {
    if (!data?.caverId || !Array.isArray(data.entranceIds)) return;
    client.invalidateQueries({ queryKey: personKeys.detail(data.caverId) });
    data.entranceIds.forEach(id => {
      client.invalidateQueries({ queryKey: entranceKeys.detail(id) });
    });
  };
  return () => {
    channels.delete(client);
    channel.close();
  };
};

export const notifyPracticeChanges = (client, caverId, entranceIds) => {
  channels.get(client)?.postMessage({ caverId, entranceIds });
};

// Keep another tab's PUT out of the gap between the status check and DELETE.
export const withPracticeLock = (caverId, entranceId, write) =>
  navigator.locks
    ? navigator.locks.request(`${channelName}:${caverId}:${entranceId}`, write)
    : write();
