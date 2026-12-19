export type AuthFeedbackState = {
  kind: 'error' | 'success';
  title: string;
  message: string;
  code?: string;
  referenceId?: string;
  fields?: Array<{ name: string; message: string }>;
};

type AuthErrorEnvelope = {
  error?: {
    code?: unknown;
    message?: unknown;
    fields?: unknown;
    correlationId?: unknown;
  };
};

type AuthAction = 'sign-in' | 'register' | 'password-reset';

function isErrorEnvelope(value: unknown): value is AuthErrorEnvelope {
  return Boolean(value && typeof value === 'object' && 'error' in value);
}

function fieldLabel(name: string): string {
  const labels: Record<string, string> = {
    name: 'Full name',
    mobile: 'Mobile number',
    email: 'Email address',
    password: 'Password',
    confirmPassword: 'Confirm password',
  };
  return labels[name] ?? name;
}

function fieldMessage(name: string, detail: string): string {
  if (name === 'mobile' && !/already registered|already uses/i.test(detail)) {
    return 'Enter a valid Bangladesh mobile number.';
  }
  if (
    name === 'email' &&
    /email/i.test(detail) &&
    !/already registered|already uses/i.test(detail)
  ) {
    return 'Enter a valid email address.';
  }
  if (name === 'password' && /too small|minimum|at least/i.test(detail)) {
    return 'Password must be at least 8 characters.';
  }
  return detail;
}

export function getAuthErrorFeedback(
  error: unknown,
  action: AuthAction,
): AuthFeedbackState {
  if (!isErrorEnvelope(error) || !error.error) {
    if (error instanceof TypeError || (error instanceof Error && /fetch|network/i.test(error.message))) {
      return {
        kind: 'error',
        title: 'Connection problem',
        message: 'Cannot reach the server. Check your internet connection and try again.',
      };
    }
    return {
      kind: 'error',
      title: 'Request failed',
      message: 'The request could not be completed. Please try again.',
    };
  }

  const { code, message, fields, correlationId } = error.error;
  const errorCode = typeof code === 'string' ? code : undefined;
  const serverMessage = typeof message === 'string' ? message : '';
  const fieldErrors =
    fields && typeof fields === 'object' && !Array.isArray(fields)
      ? Object.entries(fields).flatMap(([name, detail]) =>
          typeof detail === 'string'
            ? [{ name: fieldLabel(name), message: fieldMessage(name, detail) }]
            : [],
        )
      : [];
  const referenceId = typeof correlationId === 'string' ? correlationId : undefined;

  if (
    action === 'sign-in' &&
    (errorCode === 'UNAUTHORIZED' || errorCode === 'VALIDATION_ERROR')
  ) {
    return {
      kind: 'error',
      title: 'Sign-in failed',
      message: 'Invalid email or password. Please try again.',
    };
  }
  if (errorCode === 'UNAUTHORIZED' && action === 'password-reset') {
    return {
      kind: 'error',
      title: 'Verification failed',
      message: serverMessage || 'The code is invalid or expired. Request a new code and try again.',
      code: errorCode,
      referenceId,
    };
  }
  if (errorCode === 'CONFLICT' && action === 'register') {
    return {
      kind: 'error',
      title: 'Account already exists',
      message: serverMessage || 'An account already uses this email or mobile number. Sign in or use different details.',
      code: errorCode,
      referenceId,
      fields: fieldErrors,
    };
  }
  if (errorCode === 'RATE_LIMITED') {
    return {
      kind: 'error',
      title: 'Too many attempts',
      message: 'Too many requests. Please wait and try again.',
      code: errorCode,
    };
  }
  if (errorCode === 'VALIDATION_ERROR') {
    return {
      kind: 'error',
      title: 'Check the information you entered',
      message: serverMessage === 'Request failed validation. Fix the highlighted fields.'
        ? 'Correct the fields listed below and submit the form again.'
        : serverMessage || 'Some information is missing or invalid.',
      code: errorCode,
      referenceId,
      fields: fieldErrors,
    };
  }
  if (errorCode === 'SERVICE_ERROR' || errorCode === 'EMPTY_RESPONSE' ||
      errorCode === 'INVALID_RESPONSE' || errorCode === 'HTTP_ERROR') {
    const genericServerMessage = !serverMessage ||
      serverMessage === 'Something went wrong. Please try again.' ||
      serverMessage === 'The request could not be completed. Please try again.';
    return {
      kind: 'error',
      title: 'Server problem',
      message: genericServerMessage
        ? referenceId
          ? 'The server could not complete this request. Try again shortly. If it continues, contact support with the reference ID.'
          : 'The server could not complete this request. Try again shortly. If it continues, contact support and include the error code below.'
        : `The server could not complete this request: ${serverMessage}`,
      code: errorCode,
      referenceId,
    };
  }

  return {
    kind: 'error',
    title: 'Request failed',
    message: serverMessage || 'The request could not be completed. Please try again.',
    code: errorCode,
    referenceId,
    fields: fieldErrors,
  };
}
