import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useOnlineStatus, useUpdateAccount } from '@/hooks';
import { renderWithProviders } from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import { EmailSecuritySection } from './index';

vi.mock('@/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useOnlineStatus: vi.fn(),
  useUpdateAccount: vi.fn()
}));

const account = { id: 3, mail: 'user1@user1.com', mailIsValid: true };

const renderSection = () =>
  renderWithProviders(
    <EmailSecuritySection account={account} onSaved={vi.fn()} />,
    { messages }
  );

const openEmailForm = () => {
  fireEvent.click(screen.getByTestId('email-security-edit'));
  fireEvent.change(screen.getByLabelText(/^Email/), {
    target: { value: 'new@example.com' }
  });
};

// InputPassword's label is not tied to its input, so it is found by name.
const currentPasswordInput = () =>
  document.querySelector('input[name="currentPassword"]');

const submitEmailForm = () =>
  fireEvent.submit(screen.getByLabelText(/^Email/).closest('form'));

describe('EmailSecuritySection email change', () => {
  let mutateAsync;

  beforeEach(() => {
    mutateAsync = vi.fn().mockResolvedValue(undefined);
    useOnlineStatus.mockReturnValue(true);
    useUpdateAccount.mockReturnValue({ mutateAsync });
  });

  it('sends the current password along with the new email', async () => {
    renderSection();
    openEmailForm();
    fireEvent.change(currentPasswordInput(), {
      target: { value: 'my-current-password' }
    });
    submitEmailForm();

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        email: 'new@example.com',
        currentPassword: 'my-current-password'
      })
    );
  });

  it('does not send the change without the current password', async () => {
    renderSection();
    openEmailForm();
    submitEmailForm();

    await waitFor(() =>
      expect(currentPasswordInput()).toHaveAttribute('aria-invalid', 'true')
    );
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('says the current password is incorrect when the API answers 403', async () => {
    mutateAsync.mockRejectedValue({ status: 403 });
    renderSection();
    openEmailForm();
    fireEvent.change(currentPasswordInput(), {
      target: { value: 'wrong-password' }
    });
    submitEmailForm();

    expect(
      await screen.findByText(messages.currentPasswordIncorrect)
    ).toBeInTheDocument();
  });

  it('shows the generic error for any other failure', async () => {
    mutateAsync.mockRejectedValue({ status: 409 });
    renderSection();
    openEmailForm();
    fireEvent.change(currentPasswordInput(), {
      target: { value: 'my-current-password' }
    });
    submitEmailForm();

    expect(await screen.findByText(messages.genericError)).toBeInTheDocument();
    expect(
      screen.queryByText(messages.currentPasswordIncorrect)
    ).not.toBeInTheDocument();
  });
});
