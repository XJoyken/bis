import enCommon from "../../locales/en/common.json";
import ruCommon from "../../locales/ru/common.json";

export type Locale = "en" | "ru";

const LOCALE_STORAGE_KEY = "stratos_locale";

type CommonDict = typeof enCommon;
type ApiErrorsDict = CommonDict["apiErrors"];
type ApiErrorStringKey = Exclude<keyof ApiErrorsDict, "fields">;

const COMMON_DICTIONARIES: Record<Locale, CommonDict> = {
  en: enCommon,
  ru: ruCommon,
};

const GENERIC_HTTP_STATUS_TEXTS = new Set([
  "bad request",
  "unauthorized",
  "forbidden",
  "not found",
  "conflict",
  "unprocessable entity",
  "unprocessable content",
  "internal server error",
  "service unavailable",
]);

const EXACT_ERROR_KEYS: Record<string, ApiErrorStringKey> = {
  "Authentication credentials required.": "authRequired",
  "Invalid or expired access token.": "invalidToken",
  "User account not found or inactive.": "userNotFoundOrInactive",
  "User account is inactive.": "userInactive",
  "Invalid email or password.": "invalidCredentials",
  "Quick demo login is currently disabled.": "demoLoginDisabled",
  "Insufficient permissions for this action.": "insufficientPermissions",
  "Access denied.": "insufficientPermissions",
  "Access denied": "insufficientPermissions",
  "User not found.": "userNotFound",
  "Cannot demote or deactivate your own active administrator account.": "cannotDemoteSelfAdmin",
  "Cannot demote or deactivate the last active administrator.": "cannotDemoteLastAdmin",
  "Cannot delete your own administrator account.": "cannotDeleteSelfAdmin",
  "Cannot delete the last active administrator.": "cannotDeleteLastAdmin",
  "Company not found.": "companyNotFound",
  "Cannot delete the primary company. Designate another primary company first.":
    "cannotDeletePrimaryCompany",
  "Macro indicator not found.": "macroIndicatorNotFound",
  "Alert threshold not found.": "alertThresholdNotFound",
  "Report not found.": "reportNotFound",
  "title, executive_summary, and content_markdown are required when auto_generate is false.":
    "reportManualFieldsRequired",
  "Only the report author or an administrator can delete this report.": "reportDeleteForbidden",
  "Draft and archived reports are restricted to analysts and administrators.":
    "reportDraftArchivedRestricted",
  "Scenario not found.": "scenarioNotFound",
  "Only the scenario owner or an administrator can delete this scenario.":
    "scenarioDeleteForbidden",
  "At least 12 monthly financial records are required for scenario simulation.":
    "scenarioInsufficientData",
  "Anomaly not found.": "anomalyNotFound",
  "Insufficient historical data (minimum 30 monthly observations required).":
    "forecastInsufficientData",
  "No financial records found for this company.": "noFinancialRecords",
  "No companies available in database": "noCompaniesAvailable",
  "No companies available in database.": "noCompaniesAvailable",
  "start_year must be less than or equal to end_year": "invalidYearRange",
  "start_year must be less than or equal to end_year.": "invalidYearRange",
  "Uploaded CSV file is empty.": "csvEmpty",
  "CSV file must be valid UTF-8 text.": "csvInvalidUtf8",
  "CSV header row is missing.": "csvMissingHeader",
  "Database unavailable.": "databaseUnavailable",
  "Not Found": "status404",
  "Not found": "status404",
};

interface ParameterizedRule {
  pattern: RegExp;
  key: ApiErrorStringKey;
  extract: (match: RegExpExecArray, locale: Locale) => Record<string, string>;
}

function localizeKnownRole(roleCode: string, locale: Locale): string {
  const roles = COMMON_DICTIONARIES[locale].roles as Record<string, string>;
  return roles[roleCode] ?? roleCode;
}

const PARAMETERIZED_ERROR_RULES: ParameterizedRule[] = [
  {
    pattern: /^Role '(.+)' is not authorized for this resource\.?$/,
    key: "roleNotAuthorized",
    extract: (match, locale) => ({ role: localizeKnownRole(match[1], locale) }),
  },
  {
    pattern: /^Demo account for role '(.+)' not found\.?$/,
    key: "demoRoleNotFound",
    extract: (match, locale) => ({ role: localizeKnownRole(match[1], locale) }),
  },
  {
    pattern: /^(?:(?:A )?[Uu]ser with )?[Ee]mail '(.+)' already exists\.?$/,
    key: "userEmailExists",
    extract: (match) => ({ email: match[1] }),
  },
  {
    pattern: /^Role '(.+)' does not exist\.?$/,
    key: "roleNotFound",
    extract: (match) => ({ role: match[1] }),
  },
  {
    pattern: /^Company slug '(.+)' already exists\.?$/,
    key: "companySlugExists",
    extract: (match) => ({ slug: match[1] }),
  },
  {
    pattern: /^Company (?:with id=)?(\d+) not found\.?$/,
    key: "companyByIdNotFound",
    extract: (match) => ({ id: match[1] }),
  },
  {
    pattern: /^Macro indicator '(.+)' for (.+) already exists\.?$/,
    key: "macroIndicatorExists",
    extract: (match) => ({ code: match[1], date: match[2] }),
  },
  {
    pattern: /^Alert threshold for metric '(.+)' already exists\.?$/,
    key: "alertThresholdMetricExists",
    extract: (match) => ({ metric: match[1] }),
  },
  {
    pattern: /^Report (\d+) not found\.?$/,
    key: "reportByIdNotFound",
    extract: (match) => ({ id: match[1] }),
  },
  {
    pattern: /^Scenario (\d+) not found\.?$/,
    key: "scenarioByIdNotFound",
    extract: (match) => ({ id: match[1] }),
  },
  {
    pattern: /^Anomaly (\d+) not found\.?$/,
    key: "anomalyByIdNotFound",
    extract: (match) => ({ id: match[1] }),
  },
  {
    pattern: /^Assignee user (\d+) not found or inactive\.?$/,
    key: "assigneeUserNotFound",
    extract: (match) => ({ id: match[1] }),
  },
  {
    pattern: /^Macro series '(.+)' not found\.?$/,
    key: "macroSeriesNotFound",
    extract: (match) => ({ code: match[1] }),
  },
  {
    pattern: /^Missing required CSV columns:\s*(.+?)\.?$/,
    key: "csvMissingColumns",
    extract: (match) => ({ columns: match[1] }),
  },
  {
    pattern: /^Unsupported entity types:\s*(.+?)\.\s*Allowed:\s*(.+?)\.?$/,
    key: "unsupportedEntityTypes",
    extract: (match) => ({ types: match[1], allowed: match[2] }),
  },
];

interface ValidationIssue {
  loc?: unknown[];
  msg?: string;
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (acc, [paramKey, val]) => acc.replaceAll(`{${paramKey}}`, String(val)),
    template
  );
}

function formatErrorKey(
  key: ApiErrorStringKey,
  locale: Locale,
  params?: Record<string, string | number>
): string {
  const template = COMMON_DICTIONARIES[locale].apiErrors[key];
  return interpolate(template, params);
}

function getStatusFallbackKey(status: number): ApiErrorStringKey {
  switch (status) {
    case 400:
      return "status400";
    case 401:
      return "status401";
    case 403:
      return "status403";
    case 404:
      return "status404";
    case 409:
      return "status409";
    case 422:
      return "status422";
    case 500:
      return "status500";
    case 503:
      return "status503";
    default:
      return "unexpected";
  }
}

function hasCyrillic(text: string): boolean {
  return /[А-Яа-яЁё]/.test(text);
}

function localizeFieldName(loc: unknown[] | undefined, locale: Locale): string | null {
  if (!Array.isArray(loc) || loc.length === 0) {
    return null;
  }
  const filtered = loc
    .map((segment) => String(segment))
    .filter((segment) => segment !== "body" && segment !== "query" && segment !== "path" && segment !== "header");
  if (filtered.length === 0) {
    return null;
  }
  const fieldKey = filtered[filtered.length - 1];
  const fieldsMap = COMMON_DICTIONARIES[locale].apiErrors.fields as Record<string, string>;
  return fieldsMap[fieldKey] ?? filtered.join(".");
}

function localizeValidationReason(rawMsg: string | undefined, locale: Locale): string {
  const msg = typeof rawMsg === "string" ? rawMsg.trim() : "";
  if (!msg) {
    return formatErrorKey("validationInvalidValue", locale);
  }
  if (locale === "en") {
    return msg;
  }
  if (hasCyrillic(msg)) {
    return msg;
  }

  if (/^Field required$/i.test(msg)) {
    return formatErrorKey("validationRequired", locale);
  }
  const minChars = /^String should have at least (\d+) characters?$/i.exec(msg);
  if (minChars) {
    return formatErrorKey("validationTooShort", locale, { min: minChars[1] });
  }
  const maxChars = /^String should have at most (\d+) characters?$/i.exec(msg);
  if (maxChars) {
    return formatErrorKey("validationTooLong", locale, { max: maxChars[1] });
  }
  if (/valid email address/i.test(msg) || /invalid email/i.test(msg)) {
    return formatErrorKey("validationInvalidEmail", locale);
  }
  if (/valid (?:number|integer|decimal|float)/i.test(msg)) {
    return formatErrorKey("validationInvalidNumber", locale);
  }
  if (/valid date/i.test(msg)) {
    return formatErrorKey("validationInvalidDate", locale);
  }
  if (/valid string/i.test(msg)) {
    return formatErrorKey("validationInvalidString", locale);
  }
  if (/valid boolean/i.test(msg)) {
    return formatErrorKey("validationInvalidBoolean", locale);
  }
  const minVal = /^Input should be greater than or equal to (.+)$/i.exec(msg);
  if (minVal) {
    return formatErrorKey("validationMinValue", locale, { value: minVal[1] });
  }
  const gtVal = /^Input should be greater than (.+)$/i.exec(msg);
  if (gtVal) {
    return formatErrorKey("validationGreaterThan", locale, { value: gtVal[1] });
  }
  const maxVal = /^Input should be less than or equal to (.+)$/i.exec(msg);
  if (maxVal) {
    return formatErrorKey("validationMaxValue", locale, { value: maxVal[1] });
  }
  const ltVal = /^Input should be less than (.+)$/i.exec(msg);
  if (ltVal) {
    return formatErrorKey("validationLessThan", locale, { value: ltVal[1] });
  }
  if (/^Input should be (?:'|one of)/i.test(msg)) {
    return formatErrorKey("validationInvalidChoice", locale);
  }

  return formatErrorKey("validationInvalidValue", locale);
}

function formatValidationArray(items: unknown[], locale: Locale): string {
  const parts: string[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const issue = item as ValidationIssue;
    const field = localizeFieldName(issue.loc, locale);
    const message = localizeValidationReason(issue.msg, locale);
    if (field) {
      parts.push(formatErrorKey("validationFieldError", locale, { field, message }));
    } else if (message) {
      parts.push(message);
    }
  }
  if (parts.length === 0) {
    return formatErrorKey("status422", locale);
  }
  return parts.join("; ");
}

export function getActiveLocale(): Locale {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === "ru" || saved === "en") {
        return saved;
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
  if (typeof document !== "undefined" && document.documentElement.lang === "ru") {
    return "ru";
  }
  return "en";
}

export function localizeApiErrorDetail(
  rawDetail: unknown,
  status: number,
  localeOverride?: Locale
): string {
  const locale = localeOverride ?? getActiveLocale();

  if (Array.isArray(rawDetail)) {
    return formatValidationArray(rawDetail, locale);
  }

  if (typeof rawDetail === "string") {
    const trimmed = rawDetail.trim();
    if (!trimmed) {
      return formatErrorKey(getStatusFallbackKey(status), locale);
    }

    if (locale === "en") {
      if (GENERIC_HTTP_STATUS_TEXTS.has(trimmed.toLowerCase())) {
        return formatErrorKey(getStatusFallbackKey(status), "en");
      }
      return trimmed;
    }

    const exactKey = EXACT_ERROR_KEYS[trimmed];
    if (exactKey) {
      return formatErrorKey(exactKey, locale);
    }

    for (const rule of PARAMETERIZED_ERROR_RULES) {
      const match = rule.pattern.exec(trimmed);
      if (match) {
        return formatErrorKey(rule.key, locale, rule.extract(match, locale));
      }
    }

    if (hasCyrillic(trimmed)) {
      return trimmed;
    }

    return formatErrorKey(getStatusFallbackKey(status), locale);
  }

  return formatErrorKey(getStatusFallbackKey(status), locale);
}

export function getLocalizedErrorMessage(
  err: unknown,
  fallback?: string,
  localeOverride?: Locale
): string {
  const locale = localeOverride ?? getActiveLocale();

  if (typeof err === "object" && err !== null) {
    const maybeApiErr = err as { status?: unknown; detail?: unknown; rawDetail?: unknown };
    if (typeof maybeApiErr.status === "number" && maybeApiErr.rawDetail !== undefined) {
      return localizeApiErrorDetail(maybeApiErr.rawDetail, maybeApiErr.status, locale);
    }
    if (typeof maybeApiErr.detail === "string" && maybeApiErr.detail.trim()) {
      if (typeof maybeApiErr.status === "number") {
        return localizeApiErrorDetail(maybeApiErr.detail, maybeApiErr.status, locale);
      }
      return maybeApiErr.detail.trim();
    }
  }

  if (fallback && fallback.trim()) {
    return fallback;
  }

  if (err instanceof Error && err.message.trim()) {
    if (locale === "en" || hasCyrillic(err.message)) {
      return err.message.trim();
    }
  }

  return formatErrorKey("unexpected", locale);
}
