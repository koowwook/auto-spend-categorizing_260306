import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { TransactionRow, MainCategory, SubCategory } from "@/lib/types";

interface ConflictModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: TransactionRow | null;
  mainCategories: MainCategory[];
  subCategories: SubCategory[];
  onApplyOnce: (transactionId: number, mainCategoryId: number, subCategoryId: number) => void;
  onSaveAndApply: (transactionId: number, mainCategoryId: number, subCategoryId: number, keyword: string) => void;
}

export function ConflictModal({
  open, onOpenChange, transaction, mainCategories, subCategories,
  onApplyOnce, onSaveAndApply,
}: ConflictModalProps) {
  const [mainCategoryId, setMainCategoryId] = useState<number | null>(null);
  const [subCategoryId, setSubCategoryId] = useState<number | null>(null);
  const [rememberChoice, setRememberChoice] = useState(true);

  if (!transaction) return null;

  const keyword = transaction.description.split(" ")[0] || transaction.description;
  const filteredSubs = mainCategoryId
    ? subCategories.filter(s => s.mainCategoryId === mainCategoryId)
    : [];

  const isConflict = transaction.classificationSource === "conflict";
  const isAI = transaction.classificationSource === "ai";
  const title = isConflict ? "카테고리 충돌 해결" : isAI ? "AI 분류 확인" : "카테고리 선택";

  const matchingSubs = transaction.detectedTag
    ? subCategories.filter(s => s.standardTag === transaction.detectedTag)
    : [];

  const handleApplyOnce = () => {
    if (mainCategoryId && subCategoryId) {
      onApplyOnce(transaction.id, mainCategoryId, subCategoryId);
      onOpenChange(false);
    }
  };

  const handleSaveAndApply = () => {
    if (mainCategoryId && subCategoryId) {
      onSaveAndApply(transaction.id, mainCategoryId, subCategoryId, keyword);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle data-testid="text-conflict-title">{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="rounded-lg bg-muted/50 p-3">
            <p className="text-sm font-medium" data-testid="text-conflict-description">{transaction.description}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {transaction.amount.toLocaleString("ko-KR")}원
              {transaction.detectedTag && (
                <span className="ml-2 text-xs">Tag: {transaction.detectedTag}</span>
              )}
            </p>
          </div>

          {isConflict && matchingSubs.length > 0 && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">이 태그와 연결된 카테고리들:</Label>
              <div className="space-y-1">
                {matchingSubs.map(sub => {
                  const main = mainCategories.find(m => m.id === sub.mainCategoryId);
                  return (
                    <Button
                      key={sub.id}
                      variant="outline"
                      size="sm"
                      className="w-full justify-start text-sm"
                      onClick={() => {
                        setMainCategoryId(sub.mainCategoryId);
                        setSubCategoryId(sub.id);
                      }}
                      data-testid={`button-conflict-option-${sub.id}`}
                    >
                      {main?.name} &gt; {sub.name}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>대분류</Label>
            <Select
              value={mainCategoryId ? String(mainCategoryId) : ""}
              onValueChange={v => { setMainCategoryId(parseInt(v)); setSubCategoryId(null); }}
            >
              <SelectTrigger data-testid="select-conflict-main">
                <SelectValue placeholder="대분류 선택" />
              </SelectTrigger>
              <SelectContent>
                {mainCategories.map(cat => (
                  <SelectItem key={cat.id} value={String(cat.id)}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>소분류</Label>
            <Select
              value={subCategoryId ? String(subCategoryId) : ""}
              onValueChange={v => setSubCategoryId(parseInt(v))}
            >
              <SelectTrigger data-testid="select-conflict-sub">
                <SelectValue placeholder="소분류 선택" />
              </SelectTrigger>
              <SelectContent>
                {filteredSubs.map(sub => (
                  <SelectItem key={sub.id} value={String(sub.id)}>{sub.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="remember"
              checked={rememberChoice}
              onCheckedChange={(checked) => setRememberChoice(!!checked)}
              data-testid="checkbox-remember"
            />
            <Label htmlFor="remember" className="text-sm">
              "{keyword}" 키워드를 기억하기
            </Label>
          </div>
        </div>
        <DialogFooter className="flex gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-conflict-cancel">
            취소
          </Button>
          <Button variant="outline" onClick={handleApplyOnce} disabled={!mainCategoryId || !subCategoryId} data-testid="button-apply-once">
            이번만 적용
          </Button>
          <Button onClick={handleSaveAndApply} disabled={!mainCategoryId || !subCategoryId} data-testid="button-save-apply">
            저장 후 적용
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
