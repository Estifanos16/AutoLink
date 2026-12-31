import en from './i18n/en';

export interface FieldErrors {
  [field: string]: string | undefined;
}

export type TranslateFn = (path: string) => string;

function lookup(dict: unknown, path: string): string | undefined {
  let node = dict;
  for (const part of path.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Default translator: resolves keys against the English dictionary. */
const defaultT: TranslateFn = (path) => lookup(en, path) ?? path;

export interface RegisterFormValues {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  vehicleModelId: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

const cleanPhone = (v: string) => v.replace(/[\s\-()]/g, '');

export function validateRegister(
  values: RegisterFormValues,
  t: TranslateFn = defaultT,
): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = cleanPhone(values.phone.trim());

  if (!name) {
    errors.name = t('validation.nameRequired');
  } else if (name.length > 120) {
    errors.name = t('validation.nameTooLong');
  }

  if (!email && !phone) {
    errors.contact = t('validation.contactRequired');
  }
  if (email && !EMAIL_RE.test(email)) {
    errors.email = t('validation.emailInvalid');
  }
  if (phone && !PHONE_RE.test(phone)) {
    errors.phone = t('validation.phoneInvalid');
  }

  if (!values.password) {
    errors.password = t('validation.passwordRequired');
  } else if (values.password.length < 8) {
    errors.password = t('validation.passwordTooShort');
  } else if (values.password.length > 128) {
    errors.password = t('validation.passwordTooLong');
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = t('validation.confirmRequired');
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = t('validation.passwordsDontMatch');
  }

  if (!values.vehicleModelId) {
    errors.vehicle = t('validation.vehicleRequired');
  }

  return errors;
}

export interface ChangePasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function validateChangePassword(
  values: ChangePasswordValues,
  t: TranslateFn = defaultT,
): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.currentPassword) {
    errors.currentPassword = t('validation.currentPasswordRequired');
  }

  if (!values.newPassword) {
    errors.newPassword = t('validation.newPasswordRequired');
  } else if (values.newPassword.length < 8) {
    errors.newPassword = t('validation.passwordTooShort');
  } else if (values.newPassword.length > 128) {
    errors.newPassword = t('validation.passwordTooLong');
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = t('validation.confirmNewRequired');
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = t('validation.passwordsDontMatch');
  }

  return errors;
}

export interface ProfileFormValues {
  name: string;
  email: string;
  phone: string;
}

export function validateProfile(
  values: ProfileFormValues,
  t: TranslateFn = defaultT,
): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = cleanPhone(values.phone.trim());

  if (!name) {
    errors.name = t('validation.nameRequired');
  } else if (name.length > 120) {
    errors.name = t('validation.nameTooLong');
  }
  if (email && !EMAIL_RE.test(email)) {
    errors.email = t('validation.emailInvalid');
  }
  if (phone && !PHONE_RE.test(phone)) {
    errors.phone = t('validation.phoneInvalid');
  }
  return errors;
}

export function validateAssistanceDescription(
  description: string,
  t: TranslateFn = defaultT,
): FieldErrors {
  const errors: FieldErrors = {};
  const trimmed = description.trim();
  if (trimmed.length < 10) {
    errors.description = t('validation.descriptionTooShort');
  } else if (trimmed.length > 2000) {
    errors.description = t('validation.descriptionTooLong');
  }
  return errors;
}

export function validateLogin(
  values: {
    identifier: string;
    password: string;
  },
  t: TranslateFn = defaultT,
): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.identifier.trim()) {
    errors.identifier = t('validation.identifierRequired');
  }
  if (!values.password) {
    errors.password = t('validation.passwordRequired');
  }
  return errors;
}
