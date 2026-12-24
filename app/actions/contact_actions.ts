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

export default {
  setField,
  setStatus,
};
