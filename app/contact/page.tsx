import { ContactForm } from 'app/components/contact_form';

export const metadata = {
  title: 'Contact',
  description: 'Send Ryan Catullo a message.',
};

export default function Page() {
  return (
    <section className="px-4 py-8">
      <h1 className="font-semibold text-2xl mb-4 tracking-tighter">Contact</h1>
      <p className="mb-8">Send me a message and I will get back to you.</p>
      <ContactForm />
    </section>
  );
}
