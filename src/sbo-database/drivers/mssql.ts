import { ConnectionPool } from "mssql";

import type { SboDatabaseConfig } from "../../types";
import { getErrorMessage, verboseLog } from "../../utils";

export async function mssqlConnection(config: SboDatabaseConfig): Promise<ConnectionPool | null> {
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

    return conn;
  } catch (error) {
    const errMsg = `❌ Failed to connect to MSSQL database: ${getErrorMessage(error)}`;
    verboseLog(config.verbose, errMsg, "error");
    return null;
  }
}

export default mssqlConnection;
