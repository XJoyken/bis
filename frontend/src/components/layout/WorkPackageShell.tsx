import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCompany } from "@/lib/company-context";
import { useI18n } from "@/lib/i18n";

interface WorkPackageShellProps {
  namespace: string;
  workPackageId: string;
}

export function WorkPackageShell({ namespace, workPackageId }: WorkPackageShellProps) {
  const { t } = useI18n();
  const { selectedCompany } = useCompany();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t(`${namespace}.title`)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t(`${namespace}.subtitle`)}</p>
        </div>
        <Badge variant="secondary">
          {t("common.shell.workPackageLabel")}: {workPackageId}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t(`${namespace}.title`)}</CardTitle>
          <CardDescription>
            {t("common.shell.activeCompanyContext", {
              company: selectedCompany ? `${selectedCompany.name} (${selectedCompany.ticker})` : "—",
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t("common.shell.moduleReadyHint")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
