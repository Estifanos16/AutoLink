import { validateLogin, validateRegister } from '../src/lib/validation';

describe('validateLogin', () => {
  it('requires identifier and password', () => {
    expect(validateLogin({ identifier: '', password: '' })).toEqual({
      identifier: 'Email or phone is required',
      password: 'Password is required',
    });
  });

  it('passes with valid values', () => {
    expect(
      validateLogin({ identifier: 'driver@example.com', password: 'x' }),
    ).toEqual({});
  });
});

describe('validateRegister', () => {
  const base = {
    name: 'Test Driver',
    email: 'driver@example.com',
    phone: '',
    password: 'password123',
  };

  it('accepts a valid email registration', () => {
    expect(validateRegister(base)).toEqual({});
  });

  it('accepts a valid phone-only registration', () => {
    expect(
      validateRegister({ ...base, email: '', phone: '+251 911 234 567' }),
    ).toEqual({});
  });

  it('requires at least one of email or phone', () => {
    const errors = validateRegister({ ...base, email: '', phone: '' });
    expect(errors.contact).toBeDefined();
  });

  it('requires a name', () => {
    expect(validateRegister({ ...base, name: '  ' }).name).toBeDefined();
  });

  it('rejects invalid email format', () => {
    expect(validateRegister({ ...base, email: 'not-an-email' }).email).toBeDefined();
  });

  it('rejects invalid phone format', () => {
    expect(validateRegister({ ...base, phone: '123' }).phone).toBeDefined();
  });

  it('enforces password minimum length', () => {
    expect(validateRegister({ ...base, password: 'short' }).password).toBeDefined();
    expect(validateRegister({ ...base, password: '' }).password).toBeDefined();
  });
});
