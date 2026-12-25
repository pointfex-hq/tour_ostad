import assert from 'node:assert/strict';
import test from 'node:test';
import { getAuthErrorFeedback } from '../lib/auth-feedback';
import { workspacePathForRoles } from '../lib/role-routing';

test('routes each account to only its highest-priority workspace', () => {
  assert.equal(workspacePathForRoles(['Admin', 'Staff', 'Customer']), '/admin');
  assert.equal(workspacePathForRoles(['Guide', 'Customer']), '/staff');
  assert.equal(workspacePathForRoles(['Customer']), '/account');
  assert.equal(workspacePathForRoles(['Unknown']), null);
});

test('shows a concise sign-in error without backend diagnostics', () => {
  const feedback = getAuthErrorFeedback({
    error: {
      code: 'UNAUTHORIZED',
      message: 'Invalid credentials.',
      correlationId: 'request-123',
    },
  }, 'sign-in');

  assert.equal(feedback.title, 'Sign-in failed');
  assert.equal(feedback.message, 'Invalid email or password. Please try again.');
  assert.equal(feedback.code, undefined);
  assert.equal(feedback.referenceId, undefined);
  assert.equal(feedback.fields, undefined);
});

test('maps sign-in validation errors to the same concise credential message', () => {
  const feedback = getAuthErrorFeedback({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Request failed validation. Fix the highlighted fields.',
      fields: { email: 'Invalid email address' },
      correlationId: 'request-456',
    },
  }, 'sign-in');

  assert.equal(feedback.message, 'Invalid email or password. Please try again.');
  assert.equal(feedback.fields, undefined);
  assert.equal(feedback.referenceId, undefined);
});

test('shows readable field details for registration validation errors', () => {
  const feedback = getAuthErrorFeedback({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Request failed validation. Fix the highlighted fields.',
      fields: { mobile: 'Invalid input', email: 'Invalid email address' },
    },
  }, 'register');

  assert.equal(feedback.title, 'Check the information you entered');
  assert.deepEqual(feedback.fields, [
    { name: 'Mobile number', message: 'Enter a valid Bangladesh mobile number.' },
    { name: 'Email address', message: 'Enter a valid email address.' },
  ]);
});

test('identifies which registration detail is already in use', () => {
  const feedback = getAuthErrorFeedback({
    error: {
      code: 'CONFLICT',
      message: 'These account details are already in use.',
      fields: {
        email: 'An account already uses this email. Sign in or reset its password.',
        mobile: 'This mobile number is already registered. Use the existing account or enter a different number.',
      },
      correlationId: 'register-conflict-123',
    },
  }, 'register');

  assert.equal(feedback.title, 'Account already exists');
  assert.equal(feedback.message, 'These account details are already in use.');
  assert.deepEqual(feedback.fields, [
    { name: 'Email address', message: 'An account already uses this email. Sign in or reset its password.' },
    { name: 'Mobile number', message: 'This mobile number is already registered. Use the existing account or enter a different number.' },
  ]);
  assert.equal(feedback.referenceId, 'register-conflict-123');
});

test('surfaces server failures with their correlation reference', () => {
  const feedback = getAuthErrorFeedback({
    error: {
      code: 'SERVICE_ERROR',
      message: 'Something went wrong. Please try again.',
      correlationId: 'server-ref-456',
    },
  }, 'register');

  assert.equal(feedback.title, 'Server problem');
  assert.match(feedback.message, /contact support with the reference ID/i);
  assert.equal(feedback.referenceId, 'server-ref-456');
});

test('marks concise rate-limit feedback for timed dismissal without a reference ID', () => {
  const feedback = getAuthErrorFeedback({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait and try again.',
      correlationId: 'rate-limit-ref',
    },
  }, 'password-reset');

  assert.equal(feedback.title, 'Too many attempts');
  assert.equal(feedback.message, 'Too many requests. Please wait and try again.');
  assert.equal(feedback.code, 'RATE_LIMITED');
  assert.equal(feedback.referenceId, undefined);
});

test('distinguishes a network failure from an API error', () => {
  const feedback = getAuthErrorFeedback(new TypeError('fetch failed'), 'sign-in');
  assert.equal(feedback.title, 'Connection problem');
});

test('explains invalid or expired password reset codes', () => {
  const feedback = getAuthErrorFeedback({
    error: { code: 'UNAUTHORIZED', message: 'The code is invalid or expired. Request a new code and try again.' },
  }, 'password-reset');
  assert.equal(feedback.title, 'Verification failed');
  assert.match(feedback.message, /invalid or expired/);
});
