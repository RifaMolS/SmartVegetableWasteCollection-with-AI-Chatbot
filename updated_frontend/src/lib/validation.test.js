import { isValidPhone, validateEmail, validatePassword } from './validation';

test('phone validation accepts a real 10 digit number', () => {
  expect(isValidPhone('9876543210')).toBe(true);
});

test('phone validation rejects repeated and malformed numbers', () => {
  expect(isValidPhone('0000000000')).toBe(false);
  expect(isValidPhone('9999999999')).toBe(false);
  expect(isValidPhone('12345')).toBe(false);
});

test('email and password validation enforce expected formats', () => {
  expect(validateEmail('user@example.com')).toBe(true);
  expect(validatePassword('secure123')).toBe(true);
  expect(validatePassword('password')).toBe(false);
});
