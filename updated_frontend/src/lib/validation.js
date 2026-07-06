export const isValidPhone = (value = '') =>
  /^\d{10}$/.test(value) && !/^(\d)\1{9}$/.test(value);

export const validateRequired = (value) =>
  String(value ?? '').trim().length > 0;

export const validateEmail = (value = '') =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export const validatePassword = (value = '') =>
  value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);

export const phoneHelp =
  'Enter exactly 10 digits. Repeated values such as 0000000000 are not allowed.';
