import { act, fireEvent, screen, waitFor } from '@testing-library/react';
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

const currentPasswordInput = () => screen.getByLabelText(/^Current password/);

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
    // Lets react-hook-form's asynchronous validation settle.
    await act(async () => {
      submitEmailForm();
    });

    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('shows errors inline rather than in the global toast', () => {
    renderSection();

    expect(useUpdateAccount).toHaveBeenCalledWith({
      errorPresentation: 'inline'
    });
  });

  it('shows the API message when the API answers 400', async () => {
    mutateAsync.mockRejectedValue({
      status: 400,
      body: { message: 'Invalid email.' }
    });
    renderSection();
    openEmailForm();
    fireEvent.change(currentPasswordInput(), {
      target: { value: 'my-current-password' }
    });
    submitEmailForm();

    expect(await screen.findByText('Invalid email.')).toBeInTheDocument();
  });

  it('says there were too many requests when the API answers 429', async () => {
    mutateAsync.mockRejectedValue({ status: 429 });
    renderSection();
    openEmailForm();
    fireEvent.change(currentPasswordInput(), {
      target: { value: 'my-current-password' }
    });
    submitEmailForm();

    expect(
      await screen.findByText(messages['Too many requests'])
    ).toBeInTheDocument();
  });

  it('hides the current password again when the form is reopened', () => {
    renderSection();
    fireEvent.click(screen.getByTestId('email-security-edit'));
    fireEvent.click(
      screen.getByRole('button', {
        name: messages['toggle password visibility']
      })
    );
    expect(currentPasswordInput()).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: messages.Cancel }));
    fireEvent.click(screen.getByTestId('email-security-edit'));

    expect(currentPasswordInput()).toHaveAttribute('type', 'password');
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
