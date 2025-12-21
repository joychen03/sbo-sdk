import { type Connection, createConnection } from "@sap/hana-client";
import { getErrorMessage, VerboseLogger } from "../../utils";
import type { SboDatabaseConfig } from "../index";

export async function hanaConnection(config: SboDatabaseConfig): Promise<Connection | null> {
  const verboseLogger = new VerboseLogger(config.verbose, config.logger);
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
          verboseLogger.error(errorMessage);
          reject(err);
        }
        verboseLogger.info("✅ Connection to HANA database successfully established");
        if (config.database) {
          client.exec(`SET SCHEMA ${config.database}`, (execErr) => {
            if (execErr) {
              const errorMessage = `❌ Failed to set HANA database schema to ${config.database}: ${getErrorMessage(execErr)}`;
              verboseLogger.error(errorMessage);
              reject(execErr);
            }
            verboseLogger.info(`✅ HANA database schema set to ${config.database}`);
            resolve();
          });
        }
      });
    });

    return client;
  } catch (error) {
    const errorMessage = `❌ Failed to connect to HANA database: ${getErrorMessage(error)}`;
    verboseLogger.error(errorMessage);
    return null;
  }
}

export default hanaConnection;
