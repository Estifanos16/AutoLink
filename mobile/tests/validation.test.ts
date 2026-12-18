import {
  validateAssistanceDescription,
  validateChangePassword,
  validateLogin,
  validateProfile,
  validateRegister,
} from '../src/lib/validation';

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
    confirmPassword: 'password123',
    vehicleModelId: 'model-1',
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

  it('requires password confirmation to match', () => {
    expect(
      validateRegister({ ...base, confirmPassword: 'different' })
        .confirmPassword,
    ).toBeDefined();
    expect(
      validateRegister({ ...base, confirmPassword: '' }).confirmPassword,
    ).toBeDefined();
  });

  it('requires a vehicle selection', () => {
    expect(
      validateRegister({ ...base, vehicleModelId: '' }).vehicle,
    ).toBeDefined();
  });
});

describe('validateChangePassword', () => {
  const base = {
    currentPassword: 'old-password',
    newPassword: 'new-password-1',
    confirmPassword: 'new-password-1',
  };

  it('accepts valid values', () => {
    expect(validateChangePassword(base)).toEqual({});
  });

  it('requires the current password', () => {
    expect(
      validateChangePassword({ ...base, currentPassword: '' })
        .currentPassword,
    ).toBeDefined();
  });

  it('enforces new password length', () => {
    expect(
      validateChangePassword({ ...base, newPassword: 'short' }).newPassword,
    ).toBeDefined();
  });

  it('requires confirmation to match the new password', () => {
    expect(
      validateChangePassword({ ...base, confirmPassword: 'mismatch' })
        .confirmPassword,
    ).toBeDefined();
  });
});

describe('validateProfile', () => {
  const base = { name: 'Test Driver', email: 'd@example.com', phone: '+251911234567' };

  it('accepts valid profile values', () => {
    expect(validateProfile(base)).toEqual({});
  });

  it('allows empty email and phone (fields are optional on update)', () => {
    expect(validateProfile({ name: 'Test', email: '', phone: '' })).toEqual({});
  });

  it('requires a name', () => {
    expect(validateProfile({ ...base, name: '' }).name).toBeDefined();
  });

  it('rejects malformed email and phone when provided', () => {
    expect(validateProfile({ ...base, email: 'bad' }).email).toBeDefined();
    expect(validateProfile({ ...base, phone: '12' }).phone).toBeDefined();
  });
});

describe('validateAssistanceDescription', () => {
  it('requires at least 10 characters', () => {
    expect(validateAssistanceDescription('short').description).toBeDefined();
    expect(validateAssistanceDescription('   ').description).toBeDefined();
  });

  it('accepts a valid description', () => {
    expect(
      validateAssistanceDescription('My car will not start in the morning'),
    ).toEqual({});
  });

  it('rejects descriptions over 2000 characters', () => {
    expect(
      validateAssistanceDescription('x'.repeat(2001)).description,
    ).toBeDefined();
  });
});
