/**
 * Caches analysis results and context data across webview sessions
 */
import * as vscode from "vscode";

export interface AnalysisCacheContext {
  filePath: string;
  csvSummary: string;
  csvFiltered: string;
  codeContent: string;
  analysisType: 'ml' | 'python';
  codeSnippets?: string;
  smellNames?: string[];
  originalFiles?: {
    csvPath?: string;
    txtPath?: string;
  };
}

export class AnalysisCache {
  private cachedContext: AnalysisCacheContext | null = null;

  constructor(private context: vscode.ExtensionContext) {
    this.loadCache();
  }

  private async loadCache(): Promise<void> {
    const lastAnalysis = this.context.globalState.get<AnalysisCacheContext>('lastAnalysis');
    if (lastAnalysis) {
      this.cachedContext = lastAnalysis;
    }
  }

  public updateCache(context: AnalysisCacheContext): void {
    this.cachedContext = context;
    this.context.globalState.update('lastAnalysis', this.cachedContext);
  }

  public getCache(): AnalysisCacheContext | null {
    return this.cachedContext;
  }

  public async clearCache(): Promise<void> {
    this.cachedContext = null;
    await this.context.globalState.update('lastAnalysis', undefined);
  }

  public hasCache(): boolean {
    return this.cachedContext !== null;
  }

  public getCacheAnalysisType(): 'ml' | 'python' | null {
    return this.cachedContext?.analysisType || null;
  }

  public getCacheFilePath(): string | null {
    return this.cachedContext?.filePath || null;
  }

  public getCacheSmellNames(): string[] {
    return this.cachedContext?.smellNames || [];
  }

  public getCacheOriginalFiles(): { csvPath?: string; txtPath?: string; } | undefined {
    return this.cachedContext?.originalFiles;
  }

  public getCacheSummary(): string | null {
    return this.cachedContext?.csvSummary || null;
  }

  public getCacheCodeContent(): string | null {
    return this.cachedContext?.codeContent || null;
  }

  public getCacheCodeSnippets(): string | null {
    return this.cachedContext?.codeSnippets || null;
  }

  public getFormattedCacheData(): string | null {
    if (!this.cachedContext) return null;
    
    const isPython = this.cachedContext.analysisType === 'python';
    return isPython
      ? this.cachedContext.csvSummary + (this.cachedContext.codeSnippets ? `\n\n${this.cachedContext.codeSnippets}` : '')
      : this.cachedContext.csvSummary;
  }
}