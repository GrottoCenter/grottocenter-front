import { renderHook } from '@testing-library/react';
import { useSelector } from 'react-redux';
import { useAccount, useUpdateAccount } from '.';
import useLanguageSync from './useLanguageSync';

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: vi.fn()
}));
vi.mock('.', () => ({
  useAccount: vi.fn(),
  useUpdateAccount: vi.fn(),
  usePermissions: () => ({ isAuth: true })
}));
vi.mock('../actions/Intl', () => ({ changeLocale: vi.fn() }));

it('only saves an actual language change after a StrictMode mount', () => {
  const mutate = vi.fn();
  useUpdateAccount.mockReturnValue({ mutate });
  useAccount.mockReturnValue({ data: undefined });
  useSelector.mockReturnValue({ locale: 'fr' });
  const { rerender } = renderHook(useLanguageSync, { reactStrictMode: true });
  expect(mutate).not.toHaveBeenCalled();

  useAccount.mockReturnValue({ data: { language: 'fra' } });
  rerender();
  expect(mutate).not.toHaveBeenCalled();
  useSelector.mockReturnValue({ locale: 'en' });
  rerender();
  expect(mutate).toHaveBeenCalledExactlyOnceWith({ language: 'eng' });
});
