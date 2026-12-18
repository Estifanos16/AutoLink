process.env.EXPO_PUBLIC_API_URL = 'http://localhost:3000';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;
