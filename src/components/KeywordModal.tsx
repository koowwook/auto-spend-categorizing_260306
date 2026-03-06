import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { MainCategory, SubCategory } from "@/lib/types";

interface KeywordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedText: string;
  transactionId: number;
  onApply: (transactionId: number, mainCategoryId: number, subCategoryId: number, save: boolean) => void;
}

export function KeywordModal({
  open,
  onOpenChange,
  selectedText,
  transactionId,
  onApply,
}: KeywordModalProps) {
  const [keyword, setKeyword] = useState(selectedText);
  const [mainCategoryId, setMainCategoryId] = useState<string>("");
  const [subCategoryId, setSubCategoryId] = useState<string>("");
  const { toast } = useToast();

  useEffect(() => {
    setKeyword(selectedText);
    setMainCategoryId("");
    setSubCategoryId("");
  }, [selectedText, open]);

  const { data: mainCategories = [] } = useQuery<MainCategory[]>({
    queryKey: ["/api/categories/main"],
  });

  const { data: subCategories = [] } = useQuery<SubCategory[]>({
    queryKey: ["/api/categories/sub?mainCategoryId=" + mainCategoryId],
    enabled: !!mainCategoryId,
  });

  const saveKeywordMutation = useMutation({
    mutationFn: async (data: { keyword: string; subCategoryId: number; matchType: string }) => {
      return apiRequest("POST", "/api/keywords", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/keywords"] });
      toast({
        title: "키워드 저장 완료",
        description: `"${keyword}" 키워드가 저장되었습니다.`,
      });
    },
    onError: () => {
      toast({
        title: "저장 실패",
        description: "키워드 저장 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const handleApplyOnce = () => {
    if (!mainCategoryId || !subCategoryId) {
      toast({
        title: "카테고리 선택 필요",
        description: "대분류와 소분류를 모두 선택해주세요.",
        variant: "destructive",
      });
      return;
    }
    onApply(transactionId, parseInt(mainCategoryId), parseInt(subCategoryId), false);
    onOpenChange(false);
  };

  const handleSaveAndApply = async () => {
    if (!mainCategoryId || !subCategoryId) {
      toast({
        title: "카테고리 선택 필요",
        description: "대분류와 소분류를 모두 선택해주세요.",
        variant: "destructive",
      });
      return;
    }

    await saveKeywordMutation.mutateAsync({
      keyword,
      subCategoryId: parseInt(subCategoryId),
      matchType: "contains",
    });

    onApply(transactionId, parseInt(mainCategoryId), parseInt(subCategoryId), true);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>키워드 등록</DialogTitle>
          <DialogDescription>
            선택한 텍스트를 키워드로 등록하여 자동 분류에 활용하세요.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="keyword">키워드</Label>
            <Input
              id="keyword"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="키워드 입력"
              data-testid="input-keyword"
            />
          </div>
          <div className="space-y-2">
            <Label>대분류</Label>
            <Select value={mainCategoryId} onValueChange={(value) => {
              setMainCategoryId(value);
              setSubCategoryId("");
            }}>
              <SelectTrigger data-testid="select-main-category">
                <SelectValue placeholder="대분류 선택" />
              </SelectTrigger>
              <SelectContent>
                {mainCategories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>소분류</Label>
            <Select 
              value={subCategoryId} 
              onValueChange={setSubCategoryId}
              disabled={!mainCategoryId}
            >
              <SelectTrigger data-testid="select-sub-category">
                <SelectValue placeholder="소분류 선택" />
              </SelectTrigger>
              <SelectContent>
                {subCategories.map((sub) => (
                  <SelectItem key={sub.id} value={String(sub.id)}>
                    {sub.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel">
            취소
          </Button>
          <Button variant="secondary" onClick={handleApplyOnce} data-testid="button-apply-once">
            이번만 적용
          </Button>
          <Button 
            onClick={handleSaveAndApply} 
            disabled={saveKeywordMutation.isPending}
            data-testid="button-save-apply"
          >
            저장 후 적용
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
