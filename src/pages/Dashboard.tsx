import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { MetricCards } from "@/components/MetricCards";
import { FileUpload } from "@/components/FileUpload";
import { DataGrid } from "@/components/DataGrid";
import { ConflictModal } from "@/components/ConflictModal";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import type { TransactionRow, FilterType, DashboardMetrics, MainCategory, SubCategory, PaymentMethod } from "@/lib/types";

export default function Dashboard() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [isUploading, setIsUploading] = useState(false);
  const [conflictTransaction, setConflictTransaction] = useState<TransactionRow | null>(null);
  const { toast } = useToast();

  const { data: transactions = [], isLoading: loadingTransactions } = useQuery<TransactionRow[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: mainCategories = [] } = useQuery<MainCategory[]>({
    queryKey: ["/api/categories/main"],
  });

  const { data: subCategories = [] } = useQuery<SubCategory[]>({
    queryKey: ["/api/categories/sub/all"],
  });

  const { data: paymentMethods = [] } = useQuery<PaymentMethod[]>({
    queryKey: ["/api/payment-methods"],
  });

  const updateTransactionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, unknown> }) => {
      return apiRequest("PATCH", `/api/transactions/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    },
  });

  const confirmTransactionMutation = useMutation({
    mutationFn: async ({ id, keyword, subCategoryId }: { id: number; keyword: string; subCategoryId: number }) => {
      return apiRequest("POST", `/api/transactions/${id}/confirm`, { keyword, subCategoryId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/keywords"] });
      toast({ title: "확인 완료", description: "키워드가 저장되었습니다. 다음 업로드부터 자동 분류됩니다." });
    },
  });

  const createKeywordMutation = useMutation({
    mutationFn: async (data: { keyword: string; subCategoryId: number; matchType: string; priority: number }) => {
      return apiRequest("POST", "/api/keywords", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/keywords/all"] });
      toast({ title: "키워드 저장 완료", description: "다음 업로드부터 자동 분류됩니다." });
    },
  });

  const metrics: DashboardMetrics = useMemo(() => {
    if (!transactions.length) {
      return { total: 0, confirmed: 0, aiSuggested: 0, needsReview: 0, dateRange: { start: "", end: "" } };
    }

    const dates = transactions.map(t => t.date).sort();
    const formatDate = (d: string) => {
      const [year, month] = d.split("-");
      return `${year}.${month}`;
    };

    return {
      total: transactions.length,
      confirmed: transactions.filter(t => t.classificationSource === "user_keyword" || t.isConfirmed).length,
      aiSuggested: transactions.filter(t =>
        (t.classificationSource === "global_pattern" || t.classificationSource === "ai") && !t.isConfirmed
      ).length,
      needsReview: transactions.filter(t => t.needsReview || t.classificationSource === "conflict" || !t.classificationSource).length,
      dateRange: { start: formatDate(dates[0]), end: formatDate(dates[dates.length - 1]) },
    };
  }, [transactions]);

  const handleUpdateTransaction = useCallback((id: number, data: Record<string, unknown>) => {
    updateTransactionMutation.mutate({ id, data });
  }, [updateTransactionMutation]);

  const handleConfirmTransaction = useCallback((id: number, keyword: string, subCategoryId: number) => {
    confirmTransactionMutation.mutate({ id, keyword, subCategoryId });
  }, [confirmTransactionMutation]);

  const handleRowClick = useCallback((transaction: TransactionRow) => {
    if (transaction.needsReview || transaction.classificationSource === "conflict" || !transaction.classificationSource) {
      setConflictTransaction(transaction);
    }
  }, []);

  const handleApplyOnce = useCallback((transactionId: number, mainCategoryId: number, subCategoryId: number) => {
    updateTransactionMutation.mutate({
      id: transactionId,
      data: { mainCategoryId, subCategoryId, classificationSource: "manual", needsReview: false },
    });
  }, [updateTransactionMutation]);

  const handleSaveAndApply = useCallback((transactionId: number, mainCategoryId: number, subCategoryId: number, keyword: string) => {
    updateTransactionMutation.mutate({
      id: transactionId,
      data: { mainCategoryId, subCategoryId, classificationSource: "user_keyword", needsReview: false },
    });
    createKeywordMutation.mutate({ keyword, subCategoryId, matchType: "contains", priority: 200 });
  }, [updateTransactionMutation, createKeywordMutation]);

  const handleUploadComplete = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
  };

  if (loadingTransactions) {
    return (
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i}><CardContent className="p-4"><Skeleton className="h-4 w-20 mb-2" /><Skeleton className="h-8 w-16" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-dashboard-title">대시보드</h1>
          <p className="text-sm text-muted-foreground">거래내역을 업로드하고 AI 추천을 확인하세요</p>
        </div>
      </div>

      <MetricCards metrics={metrics} activeFilter={activeFilter} onFilterChange={setActiveFilter} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">파일 업로드</CardTitle></CardHeader>
            <CardContent className="pt-0">
              <FileUpload onUploadComplete={handleUploadComplete} isUploading={isUploading} setIsUploading={setIsUploading} />
            </CardContent>
          </Card>
        </div>
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3"><CardTitle className="text-base">분류 가이드</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-muted/50 p-3">
                <div className="text-xs font-medium text-muted-foreground mb-1">확인 완료</div>
                <p className="text-sm">사용자가 확인한 분류입니다. 자동으로 학습됩니다.</p>
              </div>
              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 p-3">
                <div className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-1">파란색 (AI 추천)</div>
                <p className="text-sm">AI가 추천한 카테고리입니다. 확인 버튼을 눌러주세요.</p>
              </div>
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3">
                <div className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-1">노란색 (검토 필요)</div>
                <p className="text-sm">미분류 또는 충돌. 클릭하여 카테고리를 선택하세요.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">거래내역</CardTitle></CardHeader>
        <CardContent className="pt-0">
          <DataGrid
            transactions={transactions}
            activeFilter={activeFilter}
            mainCategories={mainCategories}
            subCategories={subCategories}
            paymentMethods={paymentMethods}
            onUpdateTransaction={handleUpdateTransaction}
            onConfirmTransaction={handleConfirmTransaction}
            onRowClick={handleRowClick}
          />
        </CardContent>
      </Card>

      <ConflictModal
        open={!!conflictTransaction}
        onOpenChange={(open) => { if (!open) setConflictTransaction(null); }}
        transaction={conflictTransaction}
        mainCategories={mainCategories}
        subCategories={subCategories}
        onApplyOnce={handleApplyOnce}
        onSaveAndApply={handleSaveAndApply}
      />
    </div>
  );
}
