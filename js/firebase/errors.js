export class AppError extends Error {}

const AUTH_MESSAGES = {

  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'Could not create that account. Try logging in instead.',
  'auth/weak-password': 'Password is too weak. Use at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'Network problem. Check your connection and try again.',
  'auth/user-disabled': 'This account has been disabled.',
  'PERMISSION_DENIED': "You don't have permission to do that.",
  'permission-denied': "You don't have permission to do that.",
  unavailable: 'The service is unreachable right now. Please try again.',
};

export function friendlyError(error) {
  if (error instanceof AppError) return error.message;
  const known = AUTH_MESSAGES[error?.code];
  if (known) return known;
  console.error(error);
  return "That didn't go through. Check your connection and try again.";
}
