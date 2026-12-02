function jwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production.');
  }
  return 'paddock-dev-jwt-secret-change-me';
}

export const jwtModuleOptions = () => ({
  secret: jwtSecret(),
  signOptions: { expiresIn: '12h' as const },
});