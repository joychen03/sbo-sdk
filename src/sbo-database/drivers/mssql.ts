import { ConnectionPool } from "mssql";
import { getErrorMessage, VerboseLogger } from "../../utils";
import type { SboDatabaseConfig } from "../index";

export async function mssqlConnection(config: SboDatabaseConfig): Promise<ConnectionPool | null> {
  const verboseLogger = new VerboseLogger(config.verbose, config.logger);
  try {
    const conn = new ConnectionPool({
      server: config.host,
      user: config.user,
      password: config.password,
      database: config.database,
      options: {
        trustServerCertificate: true,
        trustedConnection: true,
      },
    });

    await conn.connect();

    verboseLogger.info("✅ Connection to MSSQL database successfully established");

    return conn;
  } catch (error) {
    const errMsg = `❌ Failed to connect to MSSQL database: ${getErrorMessage(error)}`;
    verboseLogger.error(errMsg);
    return null;
  }
}

export default mssqlConnection;
