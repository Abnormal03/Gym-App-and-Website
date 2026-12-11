export type ApiErrorDetails = unknown;

type ErrorRecord = Record<string, unknown>;

const asRecord = (value: unknown): ErrorRecord | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as ErrorRecord
    : null;

const formatField = (field: string) =>
  field
    .split(".")
    .map((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " "))
    .join(" ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const withField = (field: string, message: string) => {
  const prefix = `${formatField(field)}: `;
  return message.startsWith(prefix) ? message : `${prefix}${message}`;
};

const issueMessage = (item: unknown): string[] => {
  if (typeof item === "string" && item.trim()) return [item.trim()];
  const entry = asRecord(item);
  if (!entry || typeof entry.message !== "string" || !entry.message.trim()) return [];
  const path = Array.isArray(entry.path)
    ? entry.path.filter((part): part is string | number => typeof part === "string" || typeof part === "number").join(".")
    : typeof entry.field === "string"
      ? entry.field
      : "";
  return [`${path ? `${formatField(path)}: ` : ""}${entry.message.trim()}`];
};

const fieldDetails = (details: unknown): string[] => {
  if (Array.isArray(details)) return details.flatMap(issueMessage);
  const record = asRecord(details);
  if (!record) return [];

  const fieldErrors = asRecord(record.fieldErrors) ??
    (Array.isArray(record.errors) ? null : asRecord(record.errors));
  if (fieldErrors) {
    return Object.entries(fieldErrors).flatMap(([field, messages]) =>
      (Array.isArray(messages) ? messages : [messages])
        .flatMap(issueMessage)
        .map((message) => withField(field, message)),
    );
  }

  const issues = Array.isArray(record.errors)
    ? record.errors
    : Array.isArray(record.issues)
      ? record.issues
      : [];
  return issues.flatMap(issueMessage);
};

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly details?: ApiErrorDetails;
  readonly endpoint?: string;
  readonly method?: string;

  constructor(input: {
    message: string;
    status?: number;
    code?: string;
    details?: ApiErrorDetails;
    endpoint?: string;
    method?: string;
  }) {
    const details = fieldDetails(input.details);
    super(details.length ? `${input.message}\n${details.join("\n")}` : input.message);
    this.name = "ApiError";
    this.status = input.status;
    this.code = input.code;
    this.details = input.details;
    this.endpoint = input.endpoint;
    this.method = input.method;
  }
}

/** Convert API and non-API failures into useful, safe text for visible UI. */
export const getUserErrorMessage = (
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string => {
  if (error instanceof ApiError) return error.message || fallback;
  if (typeof error === "string" && error.trim()) return error.trim();

  const record = asRecord(error);
  if (record) {
    const response = asRecord(record.response);
    const body = asRecord(response?.data);
    const bodyError = asRecord(body?.error);
    const code = typeof record.code === "string" ? record.code : "";
    const serverMessage = [
      body?.message,
      bodyError?.message,
      typeof body?.error === "string" ? body.error : undefined,
    ].find((candidate): candidate is string =>
      typeof candidate === "string" && Boolean(candidate.trim()),
    );
    if (serverMessage) {
      const details = body?.details ?? bodyError?.details ?? body?.errors ?? bodyError?.errors;
      const formattedDetails = fieldDetails(details);
      return formattedDetails.length
        ? `${serverMessage.trim()}\n${formattedDetails.join("\n")}`
        : serverMessage.trim();
    }

    if (code === "ECONNABORTED" || code === "ETIMEDOUT") {
      return "The server took too long to respond. Please try again.";
    }
    if (
      code === "ERR_NETWORK" ||
      (record.isAxiosError === true && !response) ||
      (error instanceof Error && /^(network error|failed to fetch|load failed)$/i.test(error.message.trim()))
    ) {
      return "Could not reach the server. Check your internet connection and try again.";
    }

    if (response) {
      const status = typeof response.status === "number" ? response.status : undefined;
      if (status === 401) return "Your session has expired. Sign in again to continue.";
      if (status === 403) return "You do not have permission to do this.";
      if (status === 404) return "The requested item could not be found.";
      if (status === 409) return "This request conflicts with your current information. Review it and try again.";
      if (status === 422) return "Some of the information is not valid. Review the details and try again.";
      if (status === 429) return "Too many requests. Wait a moment and try again.";
      if (status !== undefined && status >= 500) {
        return "The server could not complete this request. Please try again later.";
      }
      if (status !== undefined && status >= 400) {
        return "We could not complete this request. Check the information and try again.";
      }
    }

    if (typeof record.message === "string" && record.message.trim()) {
      const message = record.message.trim();
      if (/^request failed with status code \d+$/i.test(message)) return fallback;
      return message;
    }
  }

  if (error instanceof Error && error.message.trim()) {
    const message = error.message.trim();
    if (/^request failed with status code \d+$/i.test(message)) return fallback;
    return message;
  }
  return fallback;
};
