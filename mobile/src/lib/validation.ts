export interface FieldErrors {
  [field: string]: string | undefined;
}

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

export function validateRegister(values: RegisterFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = cleanPhone(values.phone.trim());

  if (!name) {
    errors.name = 'Name is required';
  } else if (name.length > 120) {
    errors.name = 'Name must be 120 characters or fewer';
  }

  if (!email && !phone) {
    errors.contact = 'Provide an email address or phone number';
  }
  if (email && !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address';
  }
  if (phone && !PHONE_RE.test(phone)) {
    errors.phone = 'Phone must be 7-15 digits, optionally starting with +';
  }

  if (!values.password) {
    errors.password = 'Password is required';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  } else if (values.password.length > 128) {
    errors.password = 'Password must be 128 characters or fewer';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match';
  }

  if (!values.vehicleModelId) {
    errors.vehicle = 'Please select your vehicle';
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
): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.currentPassword) {
    errors.currentPassword = 'Current password is required';
  }

  if (!values.newPassword) {
    errors.newPassword = 'New password is required';
  } else if (values.newPassword.length < 8) {
    errors.newPassword = 'Password must be at least 8 characters';
  } else if (values.newPassword.length > 128) {
    errors.newPassword = 'Password must be 128 characters or fewer';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your new password';
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return errors;
}

export interface ProfileFormValues {
  name: string;
  email: string;
  phone: string;
}

export function validateProfile(values: ProfileFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = cleanPhone(values.phone.trim());

  if (!name) {
    errors.name = 'Name is required';
  } else if (name.length > 120) {
    errors.name = 'Name must be 120 characters or fewer';
  }
  if (email && !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address';
  }
  if (phone && !PHONE_RE.test(phone)) {
    errors.phone = 'Phone must be 7-15 digits, optionally starting with +';
  }
  return errors;
}

export function validateAssistanceDescription(
  description: string,
): FieldErrors {
  const errors: FieldErrors = {};
  const trimmed = description.trim();
  if (trimmed.length < 10) {
    errors.description = 'Describe the issue in at least 10 characters';
  } else if (trimmed.length > 2000) {
    errors.description = 'Description must be 2000 characters or fewer';
  }
  return errors;
}

export function validateLogin(values: {
  identifier: string;
  password: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.identifier.trim()) {
    errors.identifier = 'Email or phone is required';
  }
  if (!values.password) {
    errors.password = 'Password is required';
  }
  return errors;
}
