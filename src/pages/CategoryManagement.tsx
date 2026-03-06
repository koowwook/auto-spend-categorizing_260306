import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Plus, 
  Trash2, 
  ChevronRight,
  CreditCard,
  FolderTree,
  ImagePlus,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { getToken } from "@/lib/auth";
import type { MainCategory, SubCategory, UserKeyword, PaymentMethod } from "@/lib/types";

export default function CategoryManagement() {
  const { toast } = useToast();
  const [selectedMainCategory, setSelectedMainCategory] = useState<MainCategory | null>(null);
  const [selectedSubCategory, setSelectedSubCategory] = useState<SubCategory | null>(null);
  const [showAllKeywords, setShowAllKeywords] = useState(false);

  const [addMainCategoryOpen, setAddMainCategoryOpen] = useState(false);
  const [addSubCategoryOpen, setAddSubCategoryOpen] = useState(false);
  const [addKeywordOpen, setAddKeywordOpen] = useState(false);
  const [addPaymentMethodOpen, setAddPaymentMethodOpen] = useState(false);
  const [imageImportOpen, setImageImportOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [newMainCategoryName, setNewMainCategoryName] = useState("");
  const [newSubCategoryName, setNewSubCategoryName] = useState("");
  const [newKeyword, setNewKeyword] = useState("");
  const [newKeywordMatchType, setNewKeywordMatchType] = useState<"exact" | "contains">("contains");
  const [newPaymentMethodName, setNewPaymentMethodName] = useState("");

  const { data: mainCategories = [], isLoading: loadingMain } = useQuery<MainCategory[]>({
    queryKey: ["/api/categories/main"],
  });

  const { data: allSubCategories = [], isLoading: loadingSub } = useQuery<SubCategory[]>({
    queryKey: ["/api/categories/sub/all"],
  });

  const { data: allKeywords = [], isLoading: loadingKeywords } = useQuery<UserKeyword[]>({
    queryKey: ["/api/keywords/all"],
  });

  const { data: paymentMethods = [], isLoading: loadingPayment } = useQuery<PaymentMethod[]>({
    queryKey: ["/api/payment-methods"],
  });

  const subCategoriesForMain = allSubCategories.filter(
    (s) => s.mainCategoryId === selectedMainCategory?.id
  );

  const keywordsForSub = allKeywords.filter(
    (k) => k.subCategoryId === selectedSubCategory?.id
  );

  const addMainCategoryMutation = useMutation({
    mutationFn: async (name: string) => apiRequest("POST", "/api/categories/main", { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories/main"] });
      setAddMainCategoryOpen(false);
      setNewMainCategoryName("");
      toast({ title: "대분류 추가 완료" });
    },
    onError: () => {
      toast({ title: "추가 실패", variant: "destructive" });
    },
  });

  const addSubCategoryMutation = useMutation({
    mutationFn: async (data: { mainCategoryId: number; name: string }) =>
      apiRequest("POST", "/api/categories/sub", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories/sub/all"] });
      setAddSubCategoryOpen(false);
      setNewSubCategoryName("");
      toast({ title: "소분류 추가 완료" });
    },
    onError: () => {
      toast({ title: "추가 실패", variant: "destructive" });
    },
  });

  const addKeywordMutation = useMutation({
    mutationFn: async (data: { keyword: string; subCategoryId: number; matchType: string }) =>
      apiRequest("POST", "/api/keywords", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/keywords/all"] });
      setAddKeywordOpen(false);
      setNewKeyword("");
      toast({ title: "키워드 추가 완료" });
    },
    onError: () => {
      toast({ title: "추가 실패", variant: "destructive" });
    },
  });

  const addPaymentMethodMutation = useMutation({
    mutationFn: async (name: string) => apiRequest("POST", "/api/payment-methods", { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      setAddPaymentMethodOpen(false);
      setNewPaymentMethodName("");
      toast({ title: "결제수단 추가 완료" });
    },
    onError: () => {
      toast({ title: "추가 실패", variant: "destructive" });
    },
  });

  const deleteMainCategoryMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/categories/main/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories/main"] });
      queryClient.invalidateQueries({ queryKey: ["/api/categories/sub/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/keywords/all"] });
      setSelectedMainCategory(null);
      setSelectedSubCategory(null);
      toast({ title: "대분류 삭제 완료" });
    },
  });

  const deleteSubCategoryMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/categories/sub/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/categories/sub/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/keywords/all"] });
      setSelectedSubCategory(null);
      toast({ title: "소분류 삭제 완료" });
    },
  });

  const deleteKeywordMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/keywords/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/keywords/all"] });
      toast({ title: "키워드 삭제 완료" });
    },
  });

  const deletePaymentMethodMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/payment-methods/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      toast({ title: "결제수단 삭제 완료" });
    },
  });

  const handleImageImport = async (file: File) => {
    setIsImporting(true);
    const formData = new FormData();
    formData.append("image", file);

    try {
      const headers: Record<string, string> = {};
      const token = getToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch("/api/import-categories", {
        method: "POST",
        headers,
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "가져오기 실패");
      }

      const result = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/categories/main"] });
      queryClient.invalidateQueries({ queryKey: ["/api/categories/sub/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/keywords/all"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payment-methods"] });
      setSelectedMainCategory(null);
      setSelectedSubCategory(null);
      setImageImportOpen(false);
      toast({
        title: "카테고리 가져오기 완료",
        description: `대분류 ${result.createdMain}개, 소분류 ${result.createdSub}개 생성, 키워드 ${result.restoredKeywords}개 복원`,
      });
    } catch (error) {
      toast({
        title: "가져오기 실패",
        description: error instanceof Error ? error.message : "이미지 처리 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const isLoading = loadingMain || loadingSub || loadingKeywords || loadingPayment;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold">설정</h1>
          <p className="text-sm text-muted-foreground">
            카테고리, 키워드, 결제수단을 관리하세요
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setImageImportOpen(true)}
          data-testid="button-image-import"
        >
          <ImagePlus className="h-4 w-4 mr-2" />
          이미지에서 가져오기
        </Button>
      </div>

      <Tabs defaultValue="categories">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="categories" data-testid="tab-categories">
            <FolderTree className="h-4 w-4 mr-2" />
            카테고리 관리
          </TabsTrigger>
          <TabsTrigger value="payment" data-testid="tab-payment">
            <CreditCard className="h-4 w-4 mr-2" />
            결제수단 관리
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-10">
            <Card className="lg:col-span-4">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base">카테고리 구조</CardTitle>
                <Button
                  size="sm"
                  onClick={() => setAddMainCategoryOpen(true)}
                  data-testid="button-add-main-category"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  대분류 추가
                </Button>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px] pr-4">
                  <div className="space-y-2">
                    {mainCategories.map((main) => (
                      <div key={main.id} className="space-y-1">
                        <div
                          className={`flex items-center justify-between p-2 rounded-md cursor-pointer hover-elevate ${
                            selectedMainCategory?.id === main.id
                              ? "bg-muted"
                              : ""
                          }`}
                          onClick={() => {
                            setSelectedMainCategory(main);
                            setSelectedSubCategory(null);
                          }}
                          data-testid={`main-category-${main.id}`}
                        >
                          <span className="font-medium text-sm">{main.name}</span>
                          <div className="flex items-center gap-1">
                            <Badge variant="secondary" className="text-xs">
                              {allSubCategories.filter((s) => s.mainCategoryId === main.id).length}
                            </Badge>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteMainCategoryMutation.mutate(main.id);
                              }}
                              data-testid={`delete-main-${main.id}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        {selectedMainCategory?.id === main.id && (
                          <div className="ml-4 space-y-1">
                            {subCategoriesForMain.map((sub) => (
                              <div
                                key={sub.id}
                                className={`flex items-center justify-between p-2 rounded-md cursor-pointer hover-elevate ${
                                  selectedSubCategory?.id === sub.id
                                    ? "bg-primary/10"
                                    : ""
                                }`}
                                onClick={() => setSelectedSubCategory(sub)}
                                data-testid={`sub-category-${sub.id}`}
                              >
                                <div className="flex items-center gap-2">
                                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                                  <span className="text-sm">{sub.name}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Badge variant="outline" className="text-xs">
                                    {allKeywords.filter((k) => k.subCategoryId === sub.id).length}
                                  </Badge>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-6 w-6"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteSubCategoryMutation.mutate(sub.id);
                                    }}
                                    data-testid={`delete-sub-${sub.id}`}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full justify-start text-muted-foreground"
                              onClick={() => setAddSubCategoryOpen(true)}
                              data-testid="button-add-sub-category"
                            >
                              <Plus className="h-3 w-3 mr-2" />
                              소분류 추가
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div>
                  <CardTitle className="text-base">키워드 매핑</CardTitle>
                  {selectedSubCategory && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {selectedMainCategory?.name} / {selectedSubCategory.name}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAllKeywords(!showAllKeywords)}
                    data-testid="button-toggle-all-keywords"
                  >
                    {showAllKeywords ? "선택된 항목만" : "전체 보기"}
                  </Button>
                  {selectedSubCategory && (
                    <Button
                      size="sm"
                      onClick={() => setAddKeywordOpen(true)}
                      data-testid="button-add-keyword"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      키워드 추가
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {showAllKeywords && (
                          <>
                            <TableHead>대분류</TableHead>
                            <TableHead>소분류</TableHead>
                          </>
                        )}
                        <TableHead>키워드</TableHead>
                        <TableHead>매칭 유형</TableHead>
                        <TableHead className="w-[60px]">작업</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(showAllKeywords ? allKeywords : keywordsForSub).length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={showAllKeywords ? 5 : 3}
                            className="h-32 text-center text-muted-foreground"
                          >
                            {selectedSubCategory
                              ? "등록된 키워드가 없습니다."
                              : "소분류를 선택하면 키워드가 표시됩니다."}
                          </TableCell>
                        </TableRow>
                      ) : (
                        (showAllKeywords ? allKeywords : keywordsForSub).map((keyword) => (
                          <TableRow key={keyword.id} data-testid={`keyword-row-${keyword.id}`}>
                            {showAllKeywords && (
                              <>
                                <TableCell className="text-sm">{keyword.mainCategoryName}</TableCell>
                                <TableCell className="text-sm">{keyword.subCategoryName}</TableCell>
                              </>
                            )}
                            <TableCell className="font-medium">{keyword.keyword}</TableCell>
                            <TableCell>
                              <Badge variant={keyword.matchType === "exact" ? "default" : "secondary"}>
                                {keyword.matchType === "exact" ? "정확히 일치" : "포함"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                onClick={() => deleteKeywordMutation.mutate(keyword.id)}
                                data-testid={`delete-keyword-${keyword.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="payment" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">결제수단 목록</CardTitle>
              <Button
                size="sm"
                onClick={() => setAddPaymentMethodOpen(true)}
                data-testid="button-add-payment-method"
              >
                <Plus className="h-4 w-4 mr-1" />
                결제수단 추가
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>결제수단 이름</TableHead>
                    <TableHead className="w-[60px]">작업</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentMethods.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={2} className="h-32 text-center text-muted-foreground">
                        등록된 결제수단이 없습니다.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paymentMethods.map((pm) => (
                      <TableRow key={pm.id} data-testid={`payment-method-${pm.id}`}>
                        <TableCell className="font-medium">{pm.name}</TableCell>
                        <TableCell>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => deletePaymentMethodMutation.mutate(pm.id)}
                            data-testid={`delete-payment-${pm.id}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={addMainCategoryOpen} onOpenChange={setAddMainCategoryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>대분류 추가</DialogTitle>
            <DialogDescription>새로운 대분류 카테고리를 추가합니다.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="main-name">대분류 이름</Label>
              <Input
                id="main-name"
                value={newMainCategoryName}
                onChange={(e) => setNewMainCategoryName(e.target.value)}
                placeholder="예: 식비, 교통비"
                data-testid="input-main-category-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddMainCategoryOpen(false)}>
              취소
            </Button>
            <Button
              onClick={() => addMainCategoryMutation.mutate(newMainCategoryName)}
              disabled={!newMainCategoryName.trim() || addMainCategoryMutation.isPending}
              data-testid="button-confirm-add-main"
            >
              추가
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addSubCategoryOpen} onOpenChange={setAddSubCategoryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>소분류 추가</DialogTitle>
            <DialogDescription>
              {selectedMainCategory?.name}에 새로운 소분류를 추가합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="sub-name">소분류 이름</Label>
              <Input
                id="sub-name"
                value={newSubCategoryName}
                onChange={(e) => setNewSubCategoryName(e.target.value)}
                placeholder="예: 카페, 편의점"
                data-testid="input-sub-category-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSubCategoryOpen(false)}>
              취소
            </Button>
            <Button
              onClick={() =>
                selectedMainCategory &&
                addSubCategoryMutation.mutate({
                  mainCategoryId: selectedMainCategory.id,
                  name: newSubCategoryName,
                })
              }
              disabled={!newSubCategoryName.trim() || addSubCategoryMutation.isPending}
              data-testid="button-confirm-add-sub"
            >
              추가
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addKeywordOpen} onOpenChange={setAddKeywordOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>키워드 추가</DialogTitle>
            <DialogDescription>
              {selectedSubCategory?.name}에 새로운 키워드를 추가합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="keyword">키워드</Label>
              <Input
                id="keyword"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="예: 스타벅스"
                data-testid="input-new-keyword"
              />
            </div>
            <div className="space-y-2">
              <Label>매칭 유형</Label>
              <Select
                value={newKeywordMatchType}
                onValueChange={(v) => setNewKeywordMatchType(v as "exact" | "contains")}
              >
                <SelectTrigger data-testid="select-match-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="contains">부분 일치</SelectItem>
                  <SelectItem value="exact">정확히 일치</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddKeywordOpen(false)}>
              취소
            </Button>
            <Button
              onClick={() =>
                selectedSubCategory &&
                addKeywordMutation.mutate({
                  keyword: newKeyword,
                  subCategoryId: selectedSubCategory.id,
                  matchType: newKeywordMatchType,
                })
              }
              disabled={!newKeyword.trim() || addKeywordMutation.isPending}
              data-testid="button-confirm-add-keyword"
            >
              추가
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addPaymentMethodOpen} onOpenChange={setAddPaymentMethodOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>결제수단 추가</DialogTitle>
            <DialogDescription>새로운 결제수단을 추가합니다.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="payment-name">결제수단 이름</Label>
              <Input
                id="payment-name"
                value={newPaymentMethodName}
                onChange={(e) => setNewPaymentMethodName(e.target.value)}
                placeholder="예: 신용카드, 현금"
                data-testid="input-payment-method-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddPaymentMethodOpen(false)}>
              취소
            </Button>
            <Button
              onClick={() => addPaymentMethodMutation.mutate(newPaymentMethodName)}
              disabled={!newPaymentMethodName.trim() || addPaymentMethodMutation.isPending}
              data-testid="button-confirm-add-payment"
            >
              추가
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={imageImportOpen} onOpenChange={(open) => { if (!isImporting) setImageImportOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>이미지에서 카테고리 가져오기</DialogTitle>
            <DialogDescription>
              카테고리 구조가 보이는 이미지를 업로드하면 AI가 분석하여 카테고리를 자동으로 생성합니다.
              기존 카테고리는 교체되며, 기존 키워드는 이름이 같은 소분류에 자동 복원됩니다.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {isImporting ? (
              <div className="flex flex-col items-center justify-center py-8">
                <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
                <p className="text-sm font-medium">AI가 이미지를 분석하고 있습니다...</p>
                <p className="text-xs text-muted-foreground mt-1">잠시만 기다려주세요</p>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
                <ImagePlus className="h-10 w-10 text-muted-foreground mb-4" />
                <p className="text-sm font-medium">이미지를 클릭하여 선택</p>
                <p className="text-xs text-muted-foreground mt-1">PNG, JPG, WEBP 지원</p>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={isImporting}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageImport(file);
                    e.target.value = "";
                  }}
                  data-testid="input-image-import"
                />
              </label>
            )}
          </div>
          {!isImporting && (
            <DialogFooter>
              <Button variant="outline" onClick={() => setImageImportOpen(false)}>
                취소
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
