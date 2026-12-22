import { CheckCircle2, Database, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n";
import { advisorRiskVariant, type AdvisorRecommendation } from "./types";

interface RecommendationCardProps {
  recommendation: AdvisorRecommendation;
  index: number;
}

export function RecommendationCard({ recommendation, index }: RecommendationCardProps) {
  const { t } = useI18n();

  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {index + 1}
            </span>
            <CardTitle className="break-words leading-snug">{recommendation.title}</CardTitle>
          </div>
          <Badge variant={advisorRiskVariant(recommendation.risk_level)} className="shrink-0">
            {t(`advisor.risk.${recommendation.risk_level}`)}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3.5 text-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
            <Target className="h-3.5 w-3.5" />
            <span>{t("advisor.brief.actionLabel")}</span>
          </div>
          <p className="font-medium text-foreground">{recommendation.action}</p>
        </div>

        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("advisor.brief.rationaleLabel")}
          </div>
          <p className="text-muted-foreground leading-relaxed">{recommendation.rationale}</p>
        </div>

        <div className="rounded-md border bg-emerald-500/5 p-2.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{t("advisor.brief.impactLabel")}</span>
          </div>
          <p className="text-xs text-foreground">{recommendation.expected_impact}</p>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Database className="h-3 w-3" />
            <span>{t("advisor.brief.citedMetricsLabel")}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recommendation.cited_metrics.map((chip) => (
              <Badge
                key={chip}
                variant="outline"
                className="max-w-full whitespace-normal break-words rounded-md py-0.5 text-left font-mono text-[11px] font-medium"
              >
                {chip}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
