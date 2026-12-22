import { TopoPocContext } from './context';

it('keeps the same context when Vite evaluates the module twice', async () => {
  vi.resetModules();
  const reloaded = await import('./context');
  expect(reloaded.TopoPocContext).toBe(TopoPocContext);
});
