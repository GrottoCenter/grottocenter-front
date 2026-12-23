import {
  supportsDrawingPoints,
  toDrawingLatLng,
  toDrawingPosition
} from './topography';

it.each(['survey.svg', 'plan.JPG', 'sheet.JPEG', 'drawing.png'])(
  'uses the entire displayed %s independent of resolution',
  fileName => {
    expect(supportsDrawingPoints({ fileName })).toBe(true);
    const pos = toDrawingPosition({ lat: -200, lng: 300 }, 1000, 500);
    expect(pos).toEqual({ u: 0.3, v: 0.4 });
    expect(toDrawingLatLng(pos, 2000, 1000)).toEqual([-400, 600]);
  }
);

it('rejects margins outside the sheet and unsupported files', () => {
  expect(toDrawingPosition({ lat: 1, lng: 30 }, 100, 100)).toBeNull();
  expect(toDrawingPosition({ lat: -50, lng: 101 }, 100, 100)).toBeNull();
  expect(toDrawingPosition({ lat: -100, lng: 100 }, 100, 100)).toEqual({
    u: 1,
    v: 1
  });
  expect(supportsDrawingPoints({ fileName: 'profile.pdf' })).toBe(false);
  expect(
    supportsDrawingPoints({ fileName: 'view.jpg', isPanorama: true })
  ).toBe(false);
  expect(
    supportsDrawingPoints({ fileName: 'pending.svg', isValidated: false })
  ).toBe(false);
});
