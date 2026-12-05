// Only the token goes into browser history. The file stays in memory until the
// creation form takes ownership, so back/forward navigation cannot attach it again.
let pendingPhoto = null;
let nextToken = 0;

export const stageEntrancePhoto = (entranceId, entry) => {
  const token = ++nextToken;
  pendingPhoto = { token, entranceId, entry };
  return token;
};

export const getPendingEntrancePhoto = (token, entranceId) =>
  pendingPhoto?.token === token && pendingPhoto?.entranceId === entranceId
    ? pendingPhoto.entry
    : null;

export const clearPendingEntrancePhoto = token => {
  if (pendingPhoto?.token === token) pendingPhoto = null;
};
