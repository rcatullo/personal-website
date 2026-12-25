import nock from 'nock';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import {
  saveContactMessage,
  setField,
  setStatus,
} from 'app/actions/contact_actions';
import type { ContactAction } from 'app/actions/contact_actions';
import { initialState, reduceContactState } from 'app/reducers/contact_reducer';
import { buildNavItems } from 'services/nav_service';
import {
  buildContactNotificationSubject,
  buildContactNotificationText,
  buildContactRateLimitResponse,
  checkIsAdminEmail,
  createContactMessage,
  notifyAdminOfContactMessage,
  validateContactInput,
} from 'services/contact_service';
import { createContactMessageRequest } from 'services/contact_client_service';
import { RESEND_TIMEOUT_MS, writeEmail } from 'external/external_resend';

const valid = { name: ' Ada ', email: 'ADA@Example.com', message: ' Hi ' };

describe('validateContactInput', () => {
  it('should trim fields and lowercase email', () => {
    expect(validateContactInput(valid)).toEqual({
      name: 'Ada',
      email: 'ada@example.com',
      message: 'Hi',
      middle_initial_x: '',
    });
  });

  it('should reject non-objects and missing fields', () => {
    expect(() => validateContactInput(null)).toThrow('JSON object');
    expect(() => validateContactInput({ ...valid, name: ' ' })).toThrow('Name');
    expect(() => validateContactInput({ ...valid, email: 'nope' })).toThrow('email');
    expect(() => validateContactInput({ ...valid, message: '' })).toThrow('Message');
  });

  it('should reject overlong fields', () => {
    expect(() =>
      validateContactInput({ ...valid, name: 'x'.repeat(101) })
    ).toThrow('Name');
    expect(() =>
      validateContactInput({ ...valid, email: `${'x'.repeat(250)}@example.com` })
    ).toThrow('Email');
    expect(() =>
      validateContactInput({ ...valid, message: 'x'.repeat(5001) })
    ).toThrow('Message');
  });
});

describe('createContactMessage', () => {
  it('should silently accept honeypot submissions without storing', async () => {
    await expect(
      createContactMessage({ ...valid, middle_initial_x: 'spam.example' })
    ).resolves.toEqual({ received: true });
  });
});

describe('checkIsAdminEmail', () => {
  it('should reject when no admin is configured', () => {
    delete process.env.ADMIN_EMAIL;
    expect(checkIsAdminEmail('ada@example.com')).toBe(false);
    expect(checkIsAdminEmail(null)).toBe(false);
  });
});

describe('buildContactRateLimitResponse', () => {
  it('should allow under the limit and block over it', () => {
    const buildRequest = () =>
      new NextRequest('http://localhost:3000/api/contact', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.9' },
      });
    for (let i = 0; i < 5; i += 1) {
      expect(buildContactRateLimitResponse(buildRequest())).toBeNull();
    }
    expect(buildContactRateLimitResponse(buildRequest())?.status).toBe(429);
  });
});

describe('createContactMessageRequest', () => {
  it('should post the message to the contact API', async () => {
    const scope = nock('http://localhost:3000')
      .post('/api/contact', { ...valid, middle_initial_x: '' })
      .reply(201, { success: true });
    await createContactMessageRequest({ ...valid, middle_initial_x: '' });
    expect(scope.isDone()).toBe(true);
  });

  it('should throw the server error message on failure', async () => {
    nock('http://localhost:3000')
      .post('/api/contact')
      .reply(400, { success: false, error: 'Name is required' });
    await expect(
      createContactMessageRequest({ ...valid, middle_initial_x: '' })
    ).rejects.toThrow('Name is required');
  });

  it('should throw a generic message when the body is not JSON', async () => {
    nock('http://localhost:3000').post('/api/contact').reply(500, 'oops');
    await expect(
      createContactMessageRequest({ ...valid, middle_initial_x: '' })
    ).rejects.toThrow('Failed to send message');
  });
});

describe('reduceContactState', () => {
  it('should assign fields from setField', () => {
    const state = reduceContactState(initialState, setField('name', 'Ada'));
    expect(state.name).toBe('Ada');
    expect(state.status).toBe('idle');
  });

  it('should clear fields when sent and keep them on error', () => {
    const filled = { ...initialState, name: 'Ada', message: 'Hi' };
    expect(reduceContactState(filled, setStatus('sent'))).toEqual({
      ...initialState,
      status: 'sent',
    });
    const failed = reduceContactState(filled, setStatus('error', 'Nope'));
    expect(failed.name).toBe('Ada');
    expect(failed.error).toBe('Nope');
  });
});

describe('notifyAdminOfContactMessage', () => {
  const input = {
    name: 'Ada',
    email: 'ada@example.com',
    message: 'Hello there',
    middle_initial_x: '',
  };

  it('should build a subject and body naming the sender', () => {
    expect(buildContactNotificationSubject(input)).toContain('Ada');
    expect(buildContactNotificationText(input)).toContain('ada@example.com');
    expect(buildContactNotificationText(input)).toContain('Hello there');
  });

  it('should skip sending when no admin email is configured', async () => {
    delete process.env.ADMIN_EMAIL;
    await expect(notifyAdminOfContactMessage(input)).resolves.toBe(false);
  });

  it('should skip sending when no Resend API key is configured', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    delete process.env.RESEND_API_KEY;
    await expect(notifyAdminOfContactMessage(input)).resolves.toBe(false);
  });

  it('should send the notification through Resend', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.RESEND_API_KEY = 'test-key';
    delete process.env.CONTACT_FROM_EMAIL;
    const scope = nock('https://api.resend.com')
      .post('/emails', {
        to: 'admin@example.com',
        from: 'onboarding@resend.dev',
        reply_to: 'ada@example.com',
        subject: 'New contact message from Ada',
        text: 'Name: Ada\nEmail: ada@example.com\n\nHello there',
      })
      .reply(200, { id: 'email-id' });
    await expect(notifyAdminOfContactMessage(input)).resolves.toBe(true);
    expect(scope.isDone()).toBe(true);
  });

  it('should use the configured from address', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.RESEND_API_KEY = 'test-key';
    process.env.CONTACT_FROM_EMAIL = 'contact@example.com';
    const scope = nock('https://api.resend.com')
      .post('/emails', (body: { from: string }) => body.from === 'contact@example.com')
      .reply(200, { id: 'email-id' });
    await expect(notifyAdminOfContactMessage(input)).resolves.toBe(true);
    expect(scope.isDone()).toBe(true);
    delete process.env.CONTACT_FROM_EMAIL;
  });

  it('should not throw when Resend rejects the send', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.RESEND_API_KEY = 'test-key';
    nock('https://api.resend.com').post('/emails').reply(422, {});
    await expect(notifyAdminOfContactMessage(input)).resolves.toBe(false);
  });
});

describe('buildNavItems', () => {
  it('should show contact and hide messages for visitors', () => {
    expect(buildNavItems(false).contact).toEqual({
      name: 'contact',
      href: '/contact',
    });
    expect(buildNavItems(false).messages).toBeUndefined();
  });

  it('should replace contact with messages for the admin', () => {
    expect(buildNavItems(true).messages).toEqual({
      name: 'messages',
      href: '/admin/messages',
    });
    expect(buildNavItems(true).contact).toBeUndefined();
  });
});

describe('writeEmail', () => {
  const email = {
    to: 'admin@example.com',
    from: 'contact@example.com',
    replyTo: 'ada@example.com',
    subject: 'Hi',
    text: 'Hello',
  };

  it('should default to a five second timeout', () => {
    expect(RESEND_TIMEOUT_MS).toBe(5000);
  });

  it('should abort a slow Resend response', async () => {
    process.env.RESEND_API_KEY = 'test-key';
    nock('https://api.resend.com')
      .post('/emails')
      .reply(async () => {
        await new Promise((complete) => setTimeout(complete, 500));
        return [200, {}];
      });
    await expect(writeEmail(email, 50)).rejects.toThrow();
    nock.cleanAll();
  });

  it('should return false without an API key', async () => {
    delete process.env.RESEND_API_KEY;
    await expect(writeEmail(email)).resolves.toBe(false);
  });
});

describe('saveContactMessage', () => {
  it('should dispatch sending then sent on success', async () => {
    nock('http://localhost:3000').post('/api/contact').reply(201, {});
    const actions: ContactAction[] = [];
    const collectAction = (action: ContactAction) => actions.push(action);
    await saveContactMessage(
      { ...initialState, name: 'Ada', email: 'ada@example.com', message: 'Hi' },
      collectAction
    );
    expect(actions).toEqual([setStatus('sending'), setStatus('sent')]);
  });

  it('should dispatch sending then error with the server message', async () => {
    nock('http://localhost:3000')
      .post('/api/contact')
      .reply(400, { error: 'Name is required' });
    const actions: ContactAction[] = [];
    const collectAction = (action: ContactAction) => actions.push(action);
    await saveContactMessage({ ...initialState }, collectAction);
    expect(actions).toEqual([
      setStatus('sending'),
      setStatus('error', 'Name is required'),
    ]);
  });
});
