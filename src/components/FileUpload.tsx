import { useCallback, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileSpreadsheet, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getToken } from "@/lib/auth";

interface FileUploadProps {
  onUploadComplete: () => void;
  isUploading: boolean;
  setIsUploading: (value: boolean) => void;
}

export function FileUpload({ onUploadComplete, isUploading, setIsUploading }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const { toast } = useToast();

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter(f =>
      f.name.endsWith('.xlsx') || f.name.endsWith('.xls') || f.name.endsWith('.xlsm')
    );

    if (validFiles.length === 0) {
      toast({
        title: "잘못된 파일 형식",
        description: "엑셀 파일(.xlsx, .xls, .xlsm)만 업로드할 수 있습니다.",
        variant: "destructive",
      });
      return;
    }

    if (validFiles.length > 10) {
      toast({
        title: "파일 수 초과",
        description: "최대 10개 파일까지 업로드할 수 있습니다.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    
    const formData = new FormData();
    validFiles.forEach(file => formData.append('files', file));

    try {
      const headers: Record<string, string> = {};
      const token = getToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || '업로드 실패');
      }

      const result = await response.json();
      
      const autoTotal = (result.userKeywordMatched || 0) + (result.globalPatternMatched || 0);
      toast({
        title: "업로드 완료",
        description: `${result.filesProcessed || 1}개 파일, ${result.totalTransactions}건 처리 (자동: ${autoTotal}건, AI: ${result.aiCategorized || 0}건)`,
      });
      
      onUploadComplete();
    } catch (error) {
      toast({
        title: "업로드 실패",
        description: error instanceof Error ? error.message : "파일 업로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  }, [onUploadComplete, setIsUploading, toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
  }, [handleFiles]);

  return (
    <Card 
      className={`border-2 border-dashed transition-colors ${
        isDragging 
          ? "border-primary bg-primary/5" 
          : "border-muted-foreground/25 hover:border-primary/50"
      }`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <CardContent className="flex flex-col items-center justify-center p-8 text-center">
        {isUploading ? (
          <>
            <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
            <p className="text-sm font-medium">파일 처리 중...</p>
            <p className="text-xs text-muted-foreground mt-1">
              엑셀 파싱 및 AI 분류를 진행하고 있습니다
            </p>
          </>
        ) : (
          <>
            <div className="rounded-full bg-muted p-4 mb-4">
              {isDragging ? (
                <FileSpreadsheet className="h-8 w-8 text-primary" />
              ) : (
                <Upload className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            <p className="text-sm font-medium mb-1">
              엑셀 파일을 드래그하거나 클릭하여 업로드
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              최대 10개 파일 동시 업로드 (.xlsx, .xls, .xlsm) / 파일명 = 결제수단
            </p>
            <label>
              <input
                type="file"
                accept=".xlsx,.xls,.xlsm"
                multiple
                className="hidden"
                onChange={handleInputChange}
                data-testid="input-file-upload"
              />
              <Button variant="outline" asChild className="cursor-pointer">
                <span data-testid="button-file-select">파일 선택</span>
              </Button>
            </label>
          </>
        )}
      </CardContent>
    </Card>
  );
}
