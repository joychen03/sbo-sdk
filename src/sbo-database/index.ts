import type { Connection as HanaConn } from "@sap/hana-client";
import type { ConnectionPool as MSSQLConn } from "mssql";
import type { CustomerLogger } from "../types";
import { getErrorMessage, VerboseLogger } from "../utils";
import hanaConnection from "./drivers/hana";
import mssqlConnection from "./drivers/mssql";

export type SboDatabaseConfig = {
  type: "hana" | "mssql";
  host: string;
  user: string;
  password: string;
  port?: number;
  database?: string;
  verbose?: boolean;
  logger?: CustomerLogger;
};

export class SboDatabase {
  private connection: MSSQLConn | HanaConn | null = null;
  private readonly config: SboDatabaseConfig;
  private readonly verboseLogger: VerboseLogger;

  constructor(config: SboDatabaseConfig) {
    this.config = config;
    this.verboseLogger = new VerboseLogger(config.verbose, config.logger);
    this.verboseLogger.info("🚀 Initializing SBO Database");
    this.verboseLogger.info(`  🔗 Host => ${config.host}`);
    this.verboseLogger.info(`  🔌 Port => ${config.port || "default"}`);
    this.verboseLogger.info(`  🏢 Database => ${config.database}`);
    this.verboseLogger.info(`  👤 User => ${config.user}`);
    this.verboseLogger.info(`  🔑 Password => ${config.password}`);
  }

  async doQuery(query: string) {
    if (!this.connection) {
      this.verboseLogger.info("🔌 Connecting to SBO Database...");

      await this.connect();

      this.verboseLogger.info("✅ Connection to SBO Database established");
    }

    switch (this.config.type) {
      case "hana": {
        this.verboseLogger.info("▶️ Executing HANA Query...");

        const result = await this.doHanaQuery(query);

        this.verboseLogger.info(`✅ HANA Query executed successfully with ${result.length} rows`);

        return result;
      }
      case "mssql": {
        this.verboseLogger.info("▶️ Executing MSSQL Query...");

        const result = await this.doMSSQLQuery(query);

        this.verboseLogger.info(`✅ MSSQL Query executed successfully with ${result.length} rows`);

        return result;
      }
      default:
        this.verboseLogger.error("❌ Invalid database type");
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
            const errorMessage = `Failed to execute HANA Query: ${getErrorMessage(err)}`;
            this.verboseLogger.error(errorMessage);
            reject(err);
          }

          resolve(data);
        });
      });

      return result as unknown[];
    } catch (error) {
      const errorMessage = `Failed to execute HANA Query: ${getErrorMessage(error)}`;
      this.verboseLogger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }

  private async doMSSQLQuery(query: string) {
    try {
      const result = await (this.connection as MSSQLConn).query(query);
      return [...result.recordset] as unknown[];
    } catch (error) {
      const errorMessage = `Failed to execute MSSQL Query: ${getErrorMessage(error)}`;
      this.verboseLogger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }
}
