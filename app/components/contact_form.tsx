"use client";

import { useReducer } from 'react';
import { setField, setStatus } from 'app/actions/contact_actions';
import type { ContactField } from 'app/actions/contact_actions';
import { initialState, reduceContactState } from 'app/reducers/contact_reducer';
import { createContactMessageRequest } from 'services/contact_client_service';

const inputClassName =
  'w-full rounded-md border border-line dark:border-line-on-dark bg-transparent px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-selection';

export function ContactForm() {
  const [state, dispatch] = useReducer(reduceContactState, initialState);

  async function saveMessage(event: React.FormEvent) {
    event.preventDefault();
    dispatch(setStatus('sending'));
    try {
      await createContactMessageRequest({
        name: state.name,
        email: state.email,
        message: state.message,
        middle_initial_x: state.middle_initial_x,
      });
      dispatch(setStatus('sent'));
    } catch (error) {
      dispatch(
        setStatus(
          'error',
          error instanceof Error ? error.message : 'Failed to send message'
        )
      );
    }
  }

  function updateField(field: ContactField) {
    return (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => dispatch(setField(field, event.target.value));
  }

  if (state.status === 'sent') {
    return (
      <div
        role="status"
        className="rounded-md border border-line dark:border-line-on-dark bg-surface-muted dark:bg-surface-muted-on-dark px-6 py-8"
      >
        <h2 className="text-2xl font-semibold">Message sent</h2>
        <p className="mt-2 text-base">
          Thanks — I got it and I&apos;ll get back to you by email.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={saveMessage} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        Name
        <input
          required
          maxLength={100}
          value={state.name}
          onChange={updateField('name')}
          className={inputClassName}
          autoComplete="name"
        />
      </label>
      <label className="flex flex-col gap-1">
        Email
        <input
          required
          type="email"
          maxLength={254}
          value={state.email}
          onChange={updateField('email')}
          className={inputClassName}
          autoComplete="email"
        />
      </label>
      <label className="flex flex-col gap-1">
        Message
        <textarea
          required
          maxLength={5000}
          rows={8}
          value={state.message}
          onChange={updateField('message')}
          className={inputClassName}
        />
      </label>
      <input
        type="text"
        name="middle_initial_x"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={state.middle_initial_x}
        onChange={updateField('middle_initial_x')}
        className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden"
      />
      {state.error ? (
        <p role="alert" className="text-sm">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={state.status === 'sending'}
        className="self-start rounded-full border border-line dark:border-line-on-dark px-6 py-2 font-medium transition-colors hover:bg-surface-muted dark:hover:bg-surface-muted-on-dark focus:outline-none focus:ring-2 focus:ring-selection disabled:opacity-50"
      >
        {state.status === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
