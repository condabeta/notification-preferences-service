export type AppConfig = {
  port: number;
  logLevel: string;
  databaseUrl: string;
};

export function loadConfig(): AppConfig {
  const port = Number(process.env.PORT ?? 3000);
  if (Number.isNaN(port)) {
    throw new Error(`Invalid PORT: ${process.env.PORT}`);
  }
  const databaseUrl =
    process.env.DATABASE_URL ?? 'postgres://nps:nps@localhost:5432/nps';
  return {
    port,
    logLevel: process.env.LOG_LEVEL ?? 'info',
    databaseUrl,
  };
}
