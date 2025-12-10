import type { Connection as HanaConn } from "@sap/hana-client";
import type { ConnectionPool as MSSQLConn } from "mssql";
import type { SboDatabaseConfig } from "../types";
import { getErrorMessage, verboseLog } from "../utils";
import hanaConnection from "./drivers/hana";
import mssqlConnection from "./drivers/mssql";

export class SboDatabase {
  private connection: MSSQLConn | HanaConn | null = null;
  private readonly config: SboDatabaseConfig;

  constructor(config: SboDatabaseConfig) {
    this.config = config;
    verboseLog(config.verbose, "🚀 Initializing SBO Database");
    verboseLog(config.verbose, `  🔗 Host => ${config.host}`);
    verboseLog(config.verbose, `  🔌 Port => ${config.port || "default"}`);
    verboseLog(config.verbose, `  🏢 Database => ${config.database}`);
    verboseLog(config.verbose, `  👤 User => ${config.user}`);
    verboseLog(config.verbose, `  🔑 Password => ${config.password}`);
  }

  async doQuery(query: string) {
    if (!this.connection) {
      verboseLog(this.config.verbose, "🔌 Connecting to SBO Database...");

      await this.connect();

      verboseLog(this.config.verbose, "✅ Connection to SBO Database established");
    }

    switch (this.config.type) {
      case "hana": {
        verboseLog(this.config.verbose, "▶️ Executing HANA Query...");

        const result = await this.doHanaQuery(query);

        verboseLog(this.config.verbose, `✅ HANA Query executed successfully with ${result.length} rows`);

        return result;
      }
      case "mssql": {
        verboseLog(this.config.verbose, "▶️ Executing MSSQL Query...");

        const result = await this.doMSSQLQuery(query);

        verboseLog(this.config.verbose, `✅ MSSQL Query executed successfully with ${result.length} rows`);

        return result;
      }
      default:
        verboseLog(this.config.verbose, "❌ Invalid database type");
        throw new Error("Invalid database type");
    }
  }

  private async connect() {
    if (this.config.type === "hana") {
      this.connection = await hanaConnection(this.config);
    } else if (this.config.type === "mssql") {
      this.connection = await mssqlConnection(this.config);
    }

    return this;
  }

  private async doHanaQuery(query: string) {
    try {
      const result = await new Promise<unknown>((resolve, reject) => {
        const conn = this.connection as HanaConn;
        conn.exec(query, (err, data) => {
          if (err) {
            reject(err);
          }

          resolve(data);
        });
      });

      return result as unknown[];
    } catch (error) {
      const errorMessage = `Failed to execute HANA Query: ${getErrorMessage(error)}`;
      verboseLog(this.config.verbose, errorMessage, "error");
      throw new Error(errorMessage);
    }
  }

  private async doMSSQLQuery(query: string) {
    try {
      const result = await (this.connection as MSSQLConn).query(query);
      return [...result.recordset] as unknown[];
    } catch (error) {
      const errorMessage = `Failed to execute MSSQL Query: ${getErrorMessage(error)}`;
      verboseLog(this.config.verbose, errorMessage, "error");
      throw new Error(errorMessage);
    }
  }
}
