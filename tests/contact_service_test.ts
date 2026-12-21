import nock from 'nock';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { setField, setStatus } from 'app/actions/contact_actions';
import { initialState, reduceContactState } from 'app/reducers/contact_reducer';
import {
  buildContactRateLimitResponse,
  checkIsAdminEmail,
  createContactMessage,
  validateContactInput,
} from 'services/contact_service';
import { createContactMessageRequest } from 'services/contact_client_service';

const valid = { name: ' Ada ', email: 'ADA@Example.com', message: ' Hi ' };

describe('validateContactInput', () => {
  it('should trim fields and lowercase email', () => {
    expect(validateContactInput(valid)).toEqual({
      name: 'Ada',
      email: 'ada@example.com',
      message: 'Hi',
      website: '',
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
      createContactMessage({ ...valid, website: 'spam.example' })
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
      .post('/api/contact', { ...valid, website: '' })
      .reply(201, { success: true });
    await createContactMessageRequest({ ...valid, website: '' });
    expect(scope.isDone()).toBe(true);
  });

  it('should throw the server error message on failure', async () => {
    nock('http://localhost:3000')
      .post('/api/contact')
      .reply(400, { success: false, error: 'Name is required' });
    await expect(
      createContactMessageRequest({ ...valid, website: '' })
    ).rejects.toThrow('Name is required');
  });

  it('should throw a generic message when the body is not JSON', async () => {
    nock('http://localhost:3000').post('/api/contact').reply(500, 'oops');
    await expect(
      createContactMessageRequest({ ...valid, website: '' })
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
