import { LoginButton } from 'app/components/ui/ui_login_button';
import { getLoginErrorMessage, getSafeCallbackUrl } from 'services/login_service';

export const metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const params = await searchParams;
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl);
  const errorMessage = getLoginErrorMessage(params.error);
  return (
    <section className="flex flex-col items-center px-4 py-16 text-center">
      <h1 className="font-semibold text-2xl mb-4 tracking-tighter">Sign in</h1>
      {errorMessage ? (
        <p role="alert" className="mb-6 max-w-xs text-sm text-body dark:text-body-on-dark">
          {errorMessage}
        </p>
      ) : null}
      <LoginButton callbackUrl={callbackUrl} />
    </section>
  );
}
