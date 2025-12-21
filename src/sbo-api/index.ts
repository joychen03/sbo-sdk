import type { CustomerLogger } from "../types";
import { getErrorMessage, tryCatch, VerboseLogger } from "../utils";

const DEFAULT_RETRY_DELAY_MIN = 1000;
const DEFAULT_RETRY_DELAY_MAX = 30_000;
const DEFAULT_RETRIES = 10;

type SboApiRequestConfig = {
  entity: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  query?: string;
  headers?: Record<string, string>;
  body?: object;
  nullable?: boolean;
};

export const SBO_API_HTTP_STATUS = {
  BAD_GATEWAY: 502,
  INTERNAL_SERVER_ERROR: 500,
  NOT_FOUND: 404,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  REDIRECT: 305,
  NO_CONTENT: 204,
};

export type SboApiConfig = {
  host: string;
  port?: number;
  user: string;
  password: string;
  company: string;
  languageCode?: string;
  verbose?: boolean;
  logger?: CustomerLogger;
  preload?: boolean;
  sessionID?: string;
  retryDelayMin: number;
  retryDelayMax?: number;
  retries?: number;
};

type SboApiLoginBody = {
  CompanyDB: string;
  UserName: string;
  Password: string;
  Language?: string;
};

type SboApiLoginResponse = {
  Version: string;
  SessionId: string;
  SessionTimeout: number;
};

export type SboApiErrorRes = {
  error: {
    code: string;
    details: {
      code: string;
      message: string;
    };
    message: string;
  };
};

export class SboApi {
  private readonly baseUrl: string;
  private readonly config: SboApiConfig;
  private readonly languageCode?: string;
  private readonly verboseLogger: VerboseLogger;
  private readonly retryDelayMin: number;
  private readonly retryDelayMax: number;
  private readonly retries: number;

  private sessionID: string | null = null;

  constructor(config: SboApiConfig) {
    this.config = config;
    this.verboseLogger = new VerboseLogger(config.verbose, config.logger);
    this.baseUrl = `https://${config.host}${config.port ? `:${config.port}` : ""}/b1s/v2`;
    this.languageCode = config.languageCode;
    this.sessionID = config.sessionID || null;
    this.retryDelayMin = config.retryDelayMin ?? DEFAULT_RETRY_DELAY_MIN;
    this.retryDelayMax = config.retryDelayMax ?? DEFAULT_RETRY_DELAY_MAX;
    this.retries = config.retries ?? DEFAULT_RETRIES;

    this.verboseLogger.info("🚀 Initializing SBO API");
    this.verboseLogger.info(`  🔗 Host => ${config.host}`);
    this.verboseLogger.info(`  🔌 Port => ${config.port || "default"}`);
    this.verboseLogger.info(`  🏢 Company => ${config.company}`);
    this.verboseLogger.info(`  👤 User => ${config.user}`);
    this.verboseLogger.info(`  🔑 Password => ${config.password}`);

    if (config.preload) {
      this.verboseLogger.info("Preloading SBO API...");
      this.login()
        .catch((error) => {
          this.verboseLogger.error(`Error preloading SBO API: ${getErrorMessage(error)}`);
        })
        .finally(() => {
          this.verboseLogger.info("SBO API preloaded");
        });
    }
  }

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async login() {
    const body: SboApiLoginBody = {
      CompanyDB: this.config.company,
      UserName: this.config.user,
      Password: this.config.password,
      Language: this.languageCode,
    };

    this.verboseLogger.info("Logging in to SBO API...");

    try {
      const response = await fetch(`${this.baseUrl}/Login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = (await response.json()) as SboApiErrorRes;
        throw new Error(errorData.error.message);
      }

      const result = (await response.json()) as SboApiLoginResponse;

      this.sessionID = result.SessionId;

      this.verboseLogger.info(
        `✅ Successfully logged in to SBO API with username [${this.config.user}] for company [${this.config.company}] | Session ID => ${this.sessionID}`
      );

      return result;
    } catch (error) {
      const errorMessage = `SBO API Authentication error: ${getErrorMessage(error)}`;
      this.verboseLogger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }

  private async fetchWithRetry(url: string, options: RequestInit): Promise<Response> {
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      try {
        const response = await fetch(url, options);

        // Handle 401 - session expired
        if (response.status === SBO_API_HTTP_STATUS.UNAUTHORIZED) {
          this.verboseLogger.warn("SBO API session not found or expired. Trying to login...");
          await this.login();
          // Retry with new session
          const updatedOptions = {
            ...options,
            headers: {
              ...options.headers,
              Cookie: `B1SESSION=${this.sessionID}`,
            },
          };
          return this.fetchWithRetry(url, updatedOptions); // Don't retry 401s multiple times
        }

        // Retry on 502 or 305
        if (response.status === SBO_API_HTTP_STATUS.BAD_GATEWAY && attempt < this.retries) {
          const delay = Math.min(this.retryDelayMin * 2 ** attempt, this.retryDelayMax); // Exponential backoff, max 30s
          this.verboseLogger.warn(`SBO API Retry #${attempt + 1} | ${url} | Status ${response.status}`);
          await this.sleep(delay);
          continue;
        }

        return response;
      } catch (error) {
        if (attempt < this.retries) {
          const delay = Math.min(this.retryDelayMin * 2 ** attempt, this.retryDelayMax);
          this.verboseLogger.warn(`SBO API Retry #${attempt + 1} | ${url} | ${getErrorMessage(error)}`);
          await this.sleep(delay);
          continue;
        }
        throw error;
      }
    }

    throw new Error(`Failed after ${this.retries} retries`);
  }

  async request(config: SboApiRequestConfig) {
    try {
      const response = await this.fetchWithRetry(`${this.baseUrl}/${config.entity}${config.query || ""}`, {
        method: config.method,
        headers: {
          "Content-Type": "application/json",
          Cookie: `B1SESSION=${this.sessionID}`,
          ...config.headers,
        },
        body: config.body ? JSON.stringify(config.body) : undefined,
      });

      if (!response.ok) {
        if (response.status === SBO_API_HTTP_STATUS.NOT_FOUND && config.nullable) {
          return null;
        }

        /// const rawError = await response.text();
        const errorData = await tryCatch(response.json());

        if (errorData.error) {
          const rawError = await response.text();
          throw new Error(
            `${config.method} | SBO API error ${response.status}: Unable to parse error response - raw error: ${rawError}`
          );
        }

        const slErroData = errorData.data as unknown as SboApiErrorRes;
        const slErrorCode = slErroData?.error?.code;
        const slErrorMsg = slErroData?.error?.message;
        throw new Error(`${config.method} | SBO API error ${slErrorCode}: ${slErrorMsg}`);
      }

      // Handle no content responses
      if (response.status === SBO_API_HTTP_STATUS.NO_CONTENT || response.headers.get("content-length") === "0") {
        return;
      }

      return await response.json();
    } catch (error) {
      const errorMessage = `Failed to request SBO API: ${getErrorMessage(error)}`;
      this.verboseLogger.error(errorMessage);
      throw new Error(errorMessage);
    }
  }

  async get(entity: string, query = "", limit = 20, page = 1) {
    let sboApiQuery = "";

    if (limit === 0) {
      sboApiQuery = query ? `?${query}` : "";
    } else {
      const skip = (page - 1) * limit;
      sboApiQuery = `${query ? "&" : "?"}$skip=${skip}&$top=${limit}`;
    }

    const customHeaders = {
      Prefer: `odata.maxpagesize=${limit}`,
    };

    const data = await this.request({
      entity,
      query: sboApiQuery,
      method: "GET",
      headers: customHeaders,
    });

    return (data as { value: unknown[] }).value;
  }

  async getById(entity: string, id: string | number, query = "") {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else {
      entityId = `${id}`;
    }

    const sboApiQuery = query ? `?${query}` : "";

    const data = await this.request({
      entity: `${entity}(${entityId})`,
      query: sboApiQuery,
      method: "GET",
      nullable: true,
    });
    return data || null;
  }

  async postNoContent(entity: string, body: object) {
    const customHeaders = {
      Prefer: "return-no-content",
    };

    await this.request({ entity, method: "POST", headers: customHeaders, body });
  }

  async post(entity: string, body: object) {
    const data = await this.request({
      entity,
      method: "POST",
      body,
    });

    return data;
  }

  async patch(entity: string, id: string | number, body: object) {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else if (typeof id === "number") {
      entityId = `${id}`;
    }

    await this.request({
      entity: `${entity}(${entityId})`,
      method: "PATCH",
      body,
    });
  }

  async replace(entity: string, id: string | number, body: object) {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else {
      entityId = `${id}`;
    }

    const header = { "B1S-ReplaceCollectionsOnPatch": "true" };
    await this.request({ entity: `${entity}(${entityId})`, method: "PATCH", headers: header, body });
  }

  async delete(entity: string, id: string | number) {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else {
      entityId = `${id}`;
    }

    await this.request({ entity: `${entity}(${entityId})`, method: "DELETE" });
  }

  async cancel(entity: string, id: string | number) {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else {
      entityId = `${id}`;
    }

    await this.request({ entity: `${entity}(${entityId})/Cancel`, method: "POST" });
  }

  async reopen(entity: string, id: string | number) {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else {
      entityId = `${id}`;
    }

    await this.request({ entity: `${entity}(${entityId})/Reopen`, method: "POST" });
  }

  async close(entity: string, id: string | number) {
    let entityId = "";

    if (typeof id === "string") {
      entityId = `'${id}'`;
    } else {
      entityId = `${id}`;
    }

    await this.request({ entity: `${entity}(${entityId})/Close`, method: "POST" });
  }
}
