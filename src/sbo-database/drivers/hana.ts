import { type Connection, createConnection } from "@sap/hana-client";
import type { SboDatabaseConfig } from "../../types";
import { getErrorMessage, verboseLog } from "../../utils";

export async function hanaConnection(config: SboDatabaseConfig): Promise<Connection | null> {
  try {
    const client = createConnection({
      host: config.host,
      port: config.port,
      uid: config.user,
      pwd: config.password,
    });

    await new Promise<void>((resolve, reject) => {
      client.connect((err) => {
        if (err) {
          const errorMessage = `❌ Failed to connect to HANA database: ${getErrorMessage(err)}`;
          verboseLog(config.verbose, errorMessage, "error");
          reject(err);
        }
        verboseLog(config.verbose, "✅ Connection to HANA database successfully established");
        if (config.database) {
          client.exec(`SET SCHEMA ${config.database}`, (execErr) => {
            if (execErr) {
              const errorMessage = `❌ Failed to set HANA database schema to ${config.database}: ${getErrorMessage(execErr)}`;
              verboseLog(config.verbose, errorMessage, "error");
              reject(execErr);
            }
            verboseLog(config.verbose, `✅ HANA database schema set to ${config.database}`);
            resolve();
          });
        }
      });
    });

    return client;
  } catch (error) {
    const errorMessage = `❌ Failed to connect to HANA database: ${getErrorMessage(error)}`;
    verboseLog(config.verbose, errorMessage, "error");
    return null;
  }
}

export default hanaConnection;
