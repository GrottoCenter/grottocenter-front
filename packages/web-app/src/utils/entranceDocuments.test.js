import { getEntranceDocuments } from './entranceDocuments';

describe('documents visible from an entrance', () => {
  it('keeps the direct association when the same document is listed twice', () => {
    const direct = { id: 1, title: 'Direct' };
    const documents = getEntranceDocuments({
      documents: [direct, { id: 3, isDeleted: true }],
      caveDocuments: [{ id: 1 }, { id: 2, title: 'Inherited' }]
    });

    expect(documents).toEqual([
      direct,
      { id: 2, title: 'Inherited', isLinkedToCave: true }
    ]);
  });

  it('supports an entrance response cached before cave documents were added', () => {
    const documents = [{ id: 42 }];
    expect(getEntranceDocuments({ documents })).toEqual(documents);
  });
});
