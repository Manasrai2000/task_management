export interface EnvConfig {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_SECRET: string;
  JWT_REFRESH_EXPIRES_IN: string;
  SWAGGER_ENABLED: boolean;
}

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  return {
    NODE_ENV: String(config.NODE_ENV ?? 'development'),
    PORT: Number(config.PORT ?? 3000),
    DATABASE_URL: String(
      config.DATABASE_URL ??
        'postgresql://postgres:postgres@localhost:5432/task_management?schema=public',
    ),
    JWT_ACCESS_SECRET: String(
      config.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-in-production-32chars',
    ),
    JWT_ACCESS_EXPIRES_IN: String(config.JWT_ACCESS_EXPIRES_IN ?? '15m'),
    JWT_REFRESH_SECRET: String(
      config.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-in-production-32chars',
    ),
    JWT_REFRESH_EXPIRES_IN: String(config.JWT_REFRESH_EXPIRES_IN ?? '7d'),
    SWAGGER_ENABLED: String(config.SWAGGER_ENABLED ?? 'true') !== 'false',
  };
}
