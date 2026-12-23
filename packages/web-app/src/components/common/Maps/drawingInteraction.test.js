import {
  drawingInteractionReducer as reduce,
  idle
} from './drawingInteraction';

const position = { u: 0, v: 1 };
const menu = reduce(idle, {
  type: 'menu',
  anchor: { left: 100, top: 50, position }
});

it.each(['new', 'associate'])(
  'reaches the same %s form from the panel and menu',
  action => {
    const placing = reduce(idle, {
      type: 'place',
      action,
      position: { u: 0.5, v: 0.5 }
    });
    expect(reduce(placing, { type: 'cancel' })).toBe(idle);
    const moved = reduce(placing, { type: 'position', position });
    const form = reduce(moved, { type: 'confirm' });
    expect(form).toEqual({ mode: action, position });
    expect(reduce(menu, { type: 'place', action })).toEqual(form);
    expect(reduce(form, { type: 'interrupt' })).toBe(idle);
  }
);

it('dismisses interrupted dialogs while preserving cancellable positioning', () => {
  const interrupt = state => reduce(state, { type: 'interrupt' });
  expect(interrupt(menu)).toBe(idle);
  for (const type of ['edit', 'remove'])
    expect(interrupt(reduce(idle, { type, pointId: 1 }))).toBe(idle);
  const move = reduce(idle, { type: 'move', pointId: 1, position });
  expect(interrupt(move)).toBe(move);
  expect(reduce(move, { type: 'cancel' })).toBe(idle);
});

it('only dismisses the matching removal on success', () => {
  const removed = { type: 'removed', pointId: 1 };
  expect(reduce({ mode: 'remove', pointId: 1 }, removed)).toBe(idle);
  for (const mode of ['edit', 'remove', 'move']) {
    const current = { mode, pointId: 2 };
    expect(reduce(current, removed)).toBe(current);
  }
});
