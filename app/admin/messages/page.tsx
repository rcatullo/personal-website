import { redirect } from 'next/navigation';
import { getSessionEmail } from 'external/external_next_auth';
import { formatDate } from 'app/utils/format_date';
import {
  checkIsAdminEmail,
  listContactMessages,
} from 'services/contact_service';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Messages',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const email = await getSessionEmail();
  if (!checkIsAdminEmail(email)) {
    redirect('/login?callbackUrl=/admin/messages');
  }
  const messages = await listContactMessages(email);
  return (
    <section className="px-4 py-8">
      <h1 className="font-semibold text-2xl mb-8 tracking-tighter">Messages</h1>
      {messages.length === 0 ? (
        <p>No messages yet.</p>
      ) : (
        <ul className="flex flex-col gap-8">
          {messages.map((message) => (
            <li key={message.id}>
              <p className="font-medium">{message.name}</p>
              <p className="text-sm opacity-70">
                {message.email} · {formatDate(message.created_at)}
              </p>
              <p className="mt-2 whitespace-pre-wrap">{message.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
