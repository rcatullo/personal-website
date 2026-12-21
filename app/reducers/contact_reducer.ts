import { SET_FIELD, SET_STATUS } from 'app/actions/contact_actions';
import type { ContactAction, ContactState } from 'app/actions/contact_actions';

export const initialState: ContactState = {
  name: '',
  email: '',
  message: '',
  website: '',
  status: 'idle',
  error: null,
};

export function reduceContactState(
  state: ContactState,
  action: ContactAction
): ContactState {
  switch (action.type) {
    case SET_FIELD:
      return { ...state, [action.payload.field]: action.payload.value };
    case SET_STATUS:
      return {
        ...state,
        status: action.payload.status,
        error: action.payload.error,
        ...(action.payload.status === 'sent'
          ? { name: '', email: '', message: '', website: '' }
          : {}),
      };
  }
}

export default reduceContactState;
