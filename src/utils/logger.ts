export const logger = {
  info(message: string, details?: unknown): void {
    if (details === undefined) {
      console.info(message);
      return;
    }

    console.info(message, details);
  },

  warn(message: string, details?: unknown): void {
    if (details === undefined) {
      console.warn(message);
      return;
    }

    console.warn(message, details);
  },

  error(message: string, details?: unknown): void {
    if (details === undefined) {
      console.error(message);
      return;
    }

    console.error(message, details);
  }
};
