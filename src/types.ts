export type SboDatabaseConfig = {
  type: "hana" | "mssql";
  host: string;
  user: string;
  password: string;
  port?: number;
  database?: string;
  verbose?: boolean;
};
