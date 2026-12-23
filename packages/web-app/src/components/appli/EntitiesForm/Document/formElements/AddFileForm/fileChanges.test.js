import { IS_INTACT, IS_NEW, IS_DELETED, IS_MODIFIED } from './FileHelpers';
import { updateFile, removeFile, replaceFile } from './fileChanges';

it('restores a renamed file after replacing it and revisiting the strategy', () => {
  const plan = Object.freeze({ id: 4, fileName: 'a.png', state: IS_INTACT });
  const other = { id: 5, fileName: 'b.png', state: IS_INTACT };
  const renamed = updateFile([plan, other], plan, { fileName: 'profile.png' });
  const upload = { state: IS_NEW, fileName: 'new.png' };
  const staged = replaceFile(renamed, renamed[0], upload);
  expect(staged[0].state).toBe(IS_DELETED);
  const reviewed = replaceFile(staged, staged[0], staged[2], 'preserve');
  expect(reviewed).toHaveLength(3);
  expect(reviewed[2]).toMatchObject({
    state: IS_NEW,
    replacesFileId: 4,
    positionStrategy: 'preserve',
    isPanorama: false
  });
  expect(removeFile(reviewed, reviewed[2])).toEqual([
    { ...plan, fileName: 'profile.png', state: IS_MODIFIED },
    other
  ]);
});
