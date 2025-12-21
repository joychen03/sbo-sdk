export type CustomerLogger = {
  info: (message: string, ...args: any[]) => any;
  warn: (message: string, ...args: any[]) => any;
  error: (message: string, ...args: any[]) => any;
};
