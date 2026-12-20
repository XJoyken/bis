export function formatMetricLabel(t: (key: string) => string, metricName: string): string {
  const key = `anomalies.metrics.${metricName}`;
  const translated = t(key);
  return translated === key ? metricName : translated;
}

export function formatMethodLabel(t: (key: string) => string, method: string): string {
  const key = `anomalies.methods.${method}`;
  const translated = t(key);
  return translated === key ? method : translated;
}

export function formatMetricValue(metricName: string, value: number, locale: string): string {
  const num = new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US", {
    maximumFractionDigits: 2,
  }).format(value);
  if (metricName.includes("margin") || metricName.includes("share")) {
    return `${num}%`;
  }
  return `$${num}M`;
}
