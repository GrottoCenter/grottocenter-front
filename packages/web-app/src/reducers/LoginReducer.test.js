import { FETCH_LOGIN_SUCCESS, LOGOUT } from '@/actions/Login';
import { authTokenName } from '@/conf/config';

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

it.each(['missing', 'valid', 'expired'])(
  'initializes authorization with a %s stored token',
  async state => {
    localStorage.clear();
    const decoded = {
      id: 1,
      exp: Math.floor(Date.now() / 1000) + (state === 'valid' ? 3600 : -3600)
    };
    const token = `header.${btoa(JSON.stringify(decoded))}.signature`;
    const snapshotKey = 'grottocenter_personalMarkers_v3_1';
    localStorage.setItem(snapshotKey, '[]');
    if (state !== 'missing') localStorage.setItem(authTokenName, token);
    const { default: reducer } = await import('./LoginReducer');
    const login = reducer(undefined, { type: '@@INIT' });
    expect(login.authorizationHeader).toEqual(
      state === 'valid' ? { Authorization: `Bearer ${token}` } : undefined
    );
    expect(login.authTokenDecoded).toEqual(state === 'valid' ? decoded : null);
    expect(localStorage.getItem(snapshotKey)).toBe(
      state === 'expired' ? null : '[]'
    );
    if (state === 'expired')
      expect(localStorage.getItem(authTokenName)).toBeNull();
  }
);

it('clears only the signing-out account’s synced marker snapshots', async () => {
  const { default: reducer } = await import('./LoginReducer');
  const login = reducer(undefined, {
    type: FETCH_LOGIN_SUCCESS,
    token: 'token',
    tokenDecoded: { id: 1 }
  });
  const accountKeys = [
    'grottocenter_personalMarkers_v3_1',
    'grottocenter_personalMarkers_v3-pr-1702_1'
  ];
  const otherKeys = [
    'grottocenter_personalMarkers_v3_11',
    'grottocenter_personalMarkers_v3-pr-1702_2',
    'grottocenter_personalMarkers_v1_1'
  ];
  [...accountKeys, ...otherKeys].forEach(key =>
    localStorage.setItem(key, '[]')
  );

  reducer(login, { type: LOGOUT });

  accountKeys.forEach(key => expect(localStorage.getItem(key)).toBeNull());
  otherKeys.forEach(key => expect(localStorage.getItem(key)).toBe('[]'));
});
