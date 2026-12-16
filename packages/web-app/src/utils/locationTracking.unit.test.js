import { getGeolocationErrorMessageId } from './locationTracking';

describe('getGeolocationErrorMessageId', () => {
  it.each([
    [null, null],
    [undefined, null],
    [0, 'location.error.unavailable'],
    [1, 'location.error.denied'],
    [2, 'location.error.unavailable'],
    [3, 'location.error.timeout'],
    [42, 'location.error.unavailable']
  ])('maps error code %s to %s', (code, messageId) => {
    expect(getGeolocationErrorMessageId(code)).toBe(messageId);
  });
});
