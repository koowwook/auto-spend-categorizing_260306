import { Card, CardContent } from "@/components/ui/card";
import { FileText, CheckCircle2, Sparkles, AlertCircle } from "lucide-react";
import type { DashboardMetrics, FilterType } from "@/lib/types";

interface MetricCardsProps {
  metrics: DashboardMetrics;
  activeFilter: FilterType;
  onFilterChange: (filter: FilterType) => void;
}

export function MetricCards({ metrics, activeFilter, onFilterChange }: MetricCardsProps) {
  const cards = [
    {
      id: "all" as FilterType,
      title: "전체 내역",
      subtitle: "All Transactions",
      value: metrics.total,
      description: metrics.dateRange.start && metrics.dateRange.end 
        ? `${metrics.dateRange.start} ~ ${metrics.dateRange.end}`
        : "데이터 없음",
      icon: FileText,
      bgClass: "bg-card",
      borderClass: "",
    },
    {
      id: "confirmed" as FilterType,
      title: "확인 완료",
      subtitle: "Confirmed",
      value: metrics.confirmed,
      description: "사용자 키워드 + 확인 완료",
      icon: CheckCircle2,
      bgClass: "bg-card",
      borderClass: "",
    },
    {
      id: "ai" as FilterType,
      title: "AI 추천",
      subtitle: "AI Suggested",
      value: metrics.aiSuggested,
      description: "확인 버튼을 눌러주세요",
      icon: Sparkles,
      bgClass: "bg-blue-50 dark:bg-blue-950/30",
      borderClass: "border-blue-200 dark:border-blue-800",
    },
    {
      id: "review" as FilterType,
      title: "검토 필요",
      subtitle: "Needs Review",
      value: metrics.needsReview,
      description: "미분류 또는 충돌",
      icon: AlertCircle,
      bgClass: "bg-amber-50 dark:bg-amber-950/30",
      borderClass: "border-amber-200 dark:border-amber-800",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeFilter === card.id;
        
        return (
          <Card
            key={card.id}
            className={`cursor-pointer transition-all hover-elevate ${card.bgClass} ${card.borderClass} ${
              isActive ? "ring-2 ring-primary ring-offset-2" : ""
            }`}
            onClick={() => onFilterChange(card.id)}
            data-testid={`card-metric-${card.id}`}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">{card.subtitle}</p>
                  <p className="text-sm font-semibold">{card.title}</p>
                </div>
                <div className={`rounded-md p-2 ${
                  card.id === "ai" 
                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300" 
                    : card.id === "review"
                    ? "bg-amber-100 text-amber-600 dark:bg-amber-900 dark:text-amber-300"
                    : card.id === "confirmed"
                    ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-300"
                    : "bg-muted text-muted-foreground"
                }`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold">{card.value.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground mt-1">{card.description}</p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
