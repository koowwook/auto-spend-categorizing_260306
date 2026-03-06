import { useState, useMemo } from "react";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Copy, CheckCheck, Filter, X, Check, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { TransactionRow, FilterType, MainCategory, SubCategory, PaymentMethod } from "@/lib/types";

interface DataGridProps {
  transactions: TransactionRow[];
  activeFilter: FilterType;
  mainCategories: MainCategory[];
  subCategories: SubCategory[];
  paymentMethods: PaymentMethod[];
  onUpdateTransaction: (
    id: number,
    data: {
      mainCategoryId?: number;
      subCategoryId?: number;
      paymentMethodId?: number | null;
      classificationSource?: string;
      needsReview?: boolean;
    }
  ) => void;
  onConfirmTransaction?: (id: number, keyword: string, subCategoryId: number) => void;
  onRowClick?: (transaction: TransactionRow) => void;
}

export function DataGrid({
  transactions, activeFilter, mainCategories, subCategories, paymentMethods,
  onUpdateTransaction, onConfirmTransaction, onRowClick,
}: DataGridProps) {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);
  const { toast } = useToast();

  const isAISuggested = (t: TransactionRow) =>
    (t.classificationSource === "global_pattern" || t.classificationSource === "ai") && !t.isConfirmed;

  const isConfirmed = (t: TransactionRow) =>
    t.classificationSource === "user_keyword" || t.isConfirmed;

  const isNeedsReview = (t: TransactionRow) =>
    t.needsReview || t.classificationSource === "conflict" || !t.classificationSource;

  const filteredTransactions = useMemo(() => {
    let filtered = transactions;

    if (activeFilter === "confirmed") {
      filtered = filtered.filter(t => isConfirmed(t));
    } else if (activeFilter === "ai") {
      filtered = filtered.filter(t => isAISuggested(t));
    } else if (activeFilter === "review") {
      filtered = filtered.filter(t => isNeedsReview(t));
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(t =>
        t.description.toLowerCase().includes(term) ||
        t.mainCategoryName.toLowerCase().includes(term) ||
        t.subCategoryName.toLowerCase().includes(term)
      );
    }

    if (categoryFilter && categoryFilter !== "all") {
      filtered = filtered.filter(t => String(t.mainCategoryId) === categoryFilter);
    }

    if (paymentFilter && paymentFilter !== "all") {
      filtered = filtered.filter(t => String(t.paymentMethodId) === paymentFilter);
    }

    return filtered;
  }, [transactions, activeFilter, searchTerm, categoryFilter, paymentFilter]);

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredTransactions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTransactions.map(t => t.id)));
    }
  };

  const toggleSelect = (id: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const getRowClassName = (t: TransactionRow) => {
    if (isAISuggested(t)) return "bg-blue-50 dark:bg-blue-950/30";
    if (isNeedsReview(t)) return "bg-amber-50 dark:bg-amber-950/30";
    return "";
  };

  const formatAmount = (amount: number) => amount.toLocaleString("ko-KR");

  const copyToClipboard = (rows: TransactionRow[]) => {
    const data = rows
      .map(r => `${r.date}\t${r.mainCategoryName}\t${r.subCategoryName}\t${r.description}\t${r.amount}\t${r.paymentMethodName}`)
      .join("\n");

    navigator.clipboard.writeText(data).then(() => {
      toast({ title: "복사 완료", description: `${rows.length}건이 클립보드에 복사되었습니다.` });
    });
  };

  const getSubCategoriesForMain = (mainId: number | null) => {
    if (!mainId) return [];
    return subCategories.filter(s => s.mainCategoryId === mainId);
  };

  const getTagLabel = (tag: string | null) => {
    if (!tag) return null;
    const labels: Record<string, string> = {
      cafe: "cafe", hospital: "hospital", pharmacy: "pharmacy", insurance: "insurance",
      fastfood: "fastfood", food_general: "food", delivery: "delivery", mart: "mart",
      shopping_online: "online", taxi: "taxi", gas: "gas", transit: "transit",
      telecom: "telecom", education: "education", hair_beauty: "beauty",
      fitness: "fitness", entertainment: "entertainment", subscription: "subscription",
      clothing: "clothing", electronics: "electronics", household: "household",
      utility: "utility", books: "books", travel: "travel", alcohol: "alcohol",
      events: "events", donation: "donation", fees: "fees", pet: "pet",
      childcare: "childcare", parking: "parking", toll: "toll",
      convenience_store: "conv.store", shopping_daily: "daily", culture: "culture",
      living_utility: "living", hospital_pharmacy: "medical", transport_gas: "transport",
      lectures: "lectures", textbooks: "textbook", performance: "perform",
      maintenance: "maintain",
    };
    return labels[tag] || tag;
  };

  const handleConfirm = (e: React.MouseEvent, t: TransactionRow) => {
    e.stopPropagation();
    if (onConfirmTransaction && t.subCategoryId) {
      const keyword = t.matchedPattern || t.description;
      onConfirmTransaction(t.id, keyword, t.subCategoryId);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} data-testid="button-toggle-filters">
            <Filter className="h-4 w-4 mr-2" />
            필터
          </Button>
          {(searchTerm || categoryFilter !== "all" || paymentFilter !== "all") && (
            <Button variant="ghost" size="sm" onClick={() => { setSearchTerm(""); setCategoryFilter("all"); setPaymentFilter("all"); }} data-testid="button-clear-filters">
              <X className="h-4 w-4 mr-1" />
              초기화
            </Button>
          )}
        </div>
        <div className="text-sm text-muted-foreground">
          총 {filteredTransactions.length}건
          {selectedIds.size > 0 && ` (${selectedIds.size}건 선택)`}
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-4 p-4 bg-muted/50 rounded-lg">
          <div className="flex-1 min-w-[200px]">
            <Input placeholder="설명 검색..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} data-testid="input-search" />
          </div>
          <div className="w-[180px]">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger data-testid="select-category-filter"><SelectValue placeholder="카테고리 필터" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체 카테고리</SelectItem>
                {mainCategories.map(cat => (
                  <SelectItem key={cat.id} value={String(cat.id)}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-[180px]">
            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger data-testid="select-payment-filter"><SelectValue placeholder="결제수단 필터" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체 결제수단</SelectItem>
                {paymentMethods.map(pm => (
                  <SelectItem key={pm.id} value={String(pm.id)}>{pm.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <div className="rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[50px]">
                  <Checkbox
                    checked={filteredTransactions.length > 0 && selectedIds.size === filteredTransactions.length}
                    onCheckedChange={toggleSelectAll}
                    data-testid="checkbox-select-all"
                  />
                </TableHead>
                <TableHead className="w-[100px]">날짜</TableHead>
                <TableHead className="w-[100px]">대분류</TableHead>
                <TableHead className="w-[100px]">소분류</TableHead>
                <TableHead className="min-w-[180px]">설명</TableHead>
                <TableHead className="w-[90px] text-right">금액</TableHead>
                <TableHead className="w-[100px]">결제수단</TableHead>
                <TableHead className="w-[80px]">상태</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                    거래내역이 없습니다. 엑셀 파일을 업로드해주세요.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map(transaction => (
                  <TableRow
                    key={transaction.id}
                    className={`${getRowClassName(transaction)} ${onRowClick ? "cursor-pointer" : ""}`}
                    onClick={() => onRowClick?.(transaction)}
                    data-testid={`row-transaction-${transaction.id}`}
                  >
                    <TableCell onClick={e => e.stopPropagation()}>
                      <Checkbox
                        checked={selectedIds.has(transaction.id)}
                        onCheckedChange={() => toggleSelect(transaction.id)}
                        data-testid={`checkbox-row-${transaction.id}`}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-sm">{transaction.date}</TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <Select
                        value={transaction.mainCategoryId ? String(transaction.mainCategoryId) : ""}
                        onValueChange={value => {
                          const firstSub = subCategories.find(s => s.mainCategoryId === parseInt(value));
                          onUpdateTransaction(transaction.id, {
                            mainCategoryId: parseInt(value),
                            subCategoryId: firstSub?.id,
                            classificationSource: "manual",
                            needsReview: false,
                          });
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid={`select-main-${transaction.id}`}>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {mainCategories.map(cat => (
                            <SelectItem key={cat.id} value={String(cat.id)}>{cat.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <Select
                        value={transaction.subCategoryId ? String(transaction.subCategoryId) : ""}
                        onValueChange={value => {
                          const sub = subCategories.find(s => s.id === parseInt(value));
                          onUpdateTransaction(transaction.id, {
                            mainCategoryId: sub?.mainCategoryId,
                            subCategoryId: parseInt(value),
                            classificationSource: "manual",
                            needsReview: false,
                          });
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid={`select-sub-${transaction.id}`}>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {getSubCategoriesForMain(transaction.mainCategoryId).map(sub => (
                            <SelectItem key={sub.id} value={String(sub.id)}>{sub.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className="text-sm">{transaction.description}</span>
                        {transaction.detectedTag && (
                          <Badge variant="secondary" className="text-xs no-default-active-elevate ml-1">
                            {getTagLabel(transaction.detectedTag)}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatAmount(transaction.amount)}</TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <Select
                        value={transaction.paymentMethodId ? String(transaction.paymentMethodId) : ""}
                        onValueChange={value => {
                          onUpdateTransaction(transaction.id, { paymentMethodId: parseInt(value) });
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs" data-testid={`select-payment-${transaction.id}`}>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map(pm => (
                            <SelectItem key={pm.id} value={String(pm.id)}>{pm.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      {isAISuggested(transaction) && transaction.subCategoryId ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => handleConfirm(e, transaction)}
                          data-testid={`button-confirm-${transaction.id}`}
                        >
                          <Check className="h-3 w-3 mr-1" />
                          확인
                        </Button>
                      ) : isAISuggested(transaction) ? (
                        <Badge variant="secondary" className="text-xs no-default-active-elevate">
                          <Sparkles className="h-3 w-3 mr-1" />
                          AI
                        </Badge>
                      ) : isConfirmed(transaction) ? (
                        <Badge variant="secondary" className="text-xs no-default-active-elevate">
                          <Check className="h-3 w-3 mr-1" />
                          완료
                        </Badge>
                      ) : isNeedsReview(transaction) ? (
                        <Badge variant="secondary" className="text-xs no-default-active-elevate">
                          검토
                        </Badge>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => copyToClipboard(filteredTransactions)} data-testid="button-copy-all">
          <Copy className="h-4 w-4 mr-2" />
          전체 복사
        </Button>
        <Button
          onClick={() => copyToClipboard(filteredTransactions.filter(t => selectedIds.has(t.id)))}
          disabled={selectedIds.size === 0}
          data-testid="button-copy-selected"
        >
          <CheckCheck className="h-4 w-4 mr-2" />
          선택 복사 ({selectedIds.size})
        </Button>
      </div>
    </div>
  );
}
