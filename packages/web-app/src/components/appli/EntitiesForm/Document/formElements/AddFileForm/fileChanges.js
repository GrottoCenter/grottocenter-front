import { canSetPanorama } from '@/utils/documentPanorama';
import { IS_NEW, IS_DELETED, IS_MODIFIED } from './FileHelpers';

export const updateFile = (files, target, changes) =>
  files.map(file =>
    file === target
      ? {
          ...file,
          ...changes,
          state: file.state === IS_NEW ? IS_NEW : IS_MODIFIED
        }
      : file
  );

export const removeFile = (files, target, positionStrategy) => {
  if (target.state === IS_NEW) {
    // Discarding an upload must also restore any edits made before replacement.
    const retained = files.filter(file => file !== target);
    if (!target.replacesFileId) return retained;
    return retained.map(file =>
      file.id === target.replacesFileId
        ? { ...file, state: target.previousState }
        : file
    );
  }
  return files.map(file =>
    file === target
      ? {
          ...file,
          state: IS_DELETED,
          ...(positionStrategy && { positionStrategy })
        }
      : file
  );
};

export const replaceFile = (files, original, replacement, positionStrategy) => {
  // A strategy conflict can reopen an already staged replacement.
  const remaining = files.filter(file => file !== replacement);
  return [
    ...removeFile(remaining, original),
    {
      previousState: original.state,
      ...replacement,
      replacesFileId: original.id,
      ...(positionStrategy && { positionStrategy }),
      ...(positionStrategy === 'preserve' &&
      canSetPanorama(replacement.fileName)
        ? { isPanorama: false }
        : {})
    }
  ];
};
