export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error) || "An unknown error occurred";
}

export function verboseLog(
  verbose: boolean | undefined,
  message: string,
  level: "info" | "error" | "warning" = "info"
) {
  if (verbose) {
    switch (level) {
      case "info":
        console.log(message);
        break;
      case "error":
        console.error(message);
        break;
      case "warning":
        console.warn(message);
        break;
      default:
        console.log(message);
        break;
    }
  }
}
