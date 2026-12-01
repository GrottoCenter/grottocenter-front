// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const decoderPath = require.resolve('png-js');
const { default: PNG } = await import(decoderPath);
const browserDecoderPath = path.join(
  path.dirname(decoderPath),
  'png-js.browser.js'
);
const { default: BrowserPNG } = await import(browserDecoderPath);
const image = fs.readFileSync(
  new URL('../../../cypress/fixtures/entrance-map-tile.png', import.meta.url)
);

class WorkerScope {
  static [Symbol.hasInstance](value) {
    return value === globalThis;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('PNG decoding in the PDF worker', () => {
  it('decodes losslessly without launching a nested worker', async () => {
    vi.stubGlobal('WorkerGlobalScope', WorkerScope);
    const worker = vi.fn(() => {
      throw new Error('Nested workers must not be needed to finish the PDF');
    });
    vi.stubGlobal('Worker', worker);
    const decoder = new BrowserPNG(image);
    const decodePixelsSync = vi.spyOn(decoder, 'decodePixelsSync');
    const expected = await new PNG(image).decodePixels();
    const actual = await decoder.decodePixels();

    expect(actual).toEqual(expected);
    expect(decodePixelsSync).toHaveBeenCalledOnce();
    expect(worker).not.toHaveBeenCalled();
  });

  it('rejects invalid compressed image data', async () => {
    vi.stubGlobal('WorkerGlobalScope', WorkerScope);
    const decoder = new BrowserPNG(image);
    decoder.imgData = new Uint8Array([0]);

    await expect(decoder.decodePixels()).rejects.toThrow();
  });
});
