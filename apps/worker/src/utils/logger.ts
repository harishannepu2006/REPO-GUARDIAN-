export const logger = {
  info: (...args: any[]) => console.log(`[${new Date().toISOString()}] [WORKER] [INFO]`, ...args),
  warn: (...args: any[]) => console.warn(`[${new Date().toISOString()}] [WORKER] [WARN]`, ...args),
  error: (...args: any[]) => console.error(`[${new Date().toISOString()}] [WORKER] [ERROR]`, ...args),
  debug: (...args: any[]) => {
    if (process.env.NODE_ENV !== 'production') {
      console.debug(`[${new Date().toISOString()}] [WORKER] [DEBUG]`, ...args);
    }
  },
};
