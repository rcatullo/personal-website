import { createContactMessageRequest } from 'services/contact_client_service';

export const SET_FIELD = 'SET_FIELD';
export const SET_STATUS = 'SET_STATUS';

export type ContactStatus = 'idle' | 'sending' | 'sent' | 'error';
export type ContactField = 'name' | 'email' | 'message' | 'middle_initial_x';

export interface ContactState {
  name: string;
  email: string;
  message: string;
  middle_initial_x: string;
  status: ContactStatus;
  error: string | null;
}

export type ContactAction =
  | { type: typeof SET_FIELD; payload: { field: ContactField; value: string } }
  | {
      type: typeof SET_STATUS;
      payload: { status: ContactStatus; error: string | null };
    };

export const setField = (field: ContactField, value: string): ContactAction => ({
  type: SET_FIELD,
  payload: { field, value },
});

export const setStatus = (
  status: ContactStatus,
  error: string | null = null
): ContactAction => ({
  type: SET_STATUS,
  payload: { status, error },
});

export async function saveContactMessage(
  state: ContactState,
  dispatch: (action: ContactAction) => void
): Promise<void> {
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

export default {
  setField,
  setStatus,
  saveContactMessage,
};
