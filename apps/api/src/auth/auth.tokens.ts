function jwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[pms] JWT_SECRET is missing in production — set it in apps/api/.env on the server. Using a temporary fallback until then.',
    );
    return 'paddock-production-set-jwt-secret-in-env';
  }
  return 'paddock-dev-jwt-secret-change-me';
}

export const jwtModuleOptions = () => ({
  secret: jwtSecret(),
  signOptions: { expiresIn: '12h' as const },
});