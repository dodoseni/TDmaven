/**
 * Main sidebar provider for VS Code webview - manages UI and coordinates between components
 */
import * as vscode from "vscode";
import { WebviewHTML } from "./webview/WebviewHTML";
import { LLMClientManager } from "./llm/LLMClientManager";
import { SessionManager } from "./session/SessionManager";
import { AnalysisCache } from "./cache/AnalysisCache";
import { MessageHandler } from "./handlers/MessageHandler";

export class SidebarProvider implements vscode.WebviewViewProvider {
  _view?: vscode.WebviewView;
  _doc?: vscode.TextDocument;
  private sessionManager: SessionManager;
  private llmManager: LLMClientManager;
  private analysisCache: AnalysisCache;
  private messageHandler: MessageHandler;
  private webviewHTML: WebviewHTML;
  private llmAbortController: AbortController | null = null;

  constructor(private readonly _extensionUri: vscode.Uri, context: vscode.ExtensionContext) {
    this.sessionManager = new SessionManager(context);
    this.llmManager = new LLMClientManager();
    this.analysisCache = new AnalysisCache(context);
    this.webviewHTML = new WebviewHTML(this._extensionUri);
    this.messageHandler = new MessageHandler(
      this.sessionManager,
      this.llmManager,
      this.analysisCache
    );
  }

  public resolveWebviewView(webviewView: vscode.WebviewView) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    };

    webviewView.webview.html = this.webviewHTML.getHtmlForWebview(webviewView.webview);
    
    this.restoreSessionState();
    this.restoreAnalysisCache();
    
    webviewView.webview.onDidReceiveMessage(async (data) => {
      await this.messageHandler.handleMessage(
        data, 
        webviewView.webview, 
        this.llmAbortController,
        (controller: AbortController | null) => {
          this.llmAbortController = controller;
        }
      );
    });
  }

  private restoreSessionState(): void {
    const sessionInfo = this.sessionManager.getSessionInfo();
    if (sessionInfo) {
      this._view?.webview.postMessage({
        command: 'sessionInfo',
        ...sessionInfo
      });
    }
  }

  private restoreAnalysisCache(): void {
    const cachedContext = this.analysisCache.getCache();
    if (cachedContext) {
      const isPython = cachedContext.analysisType === 'python';
      const data = isPython
        ? cachedContext.csvSummary + (cachedContext.codeSnippets ? `\n\n${cachedContext.codeSnippets}` : '')
        : cachedContext.csvSummary;
      
      this._view?.webview.postMessage({
        command: 'analysisResult',
        data,
        smells: cachedContext.smellNames || [],
        analysisType: cachedContext.analysisType
      });
    }
  }

  public sendMessage(message: any) {
    if (this._view) {
      this._view.webview.postMessage(message);
    }
  }

  public revive(panel: vscode.WebviewView) {
    this._view = panel;
  }

  public getCurrentSession() {
    return this.sessionManager.getCurrentSession();
  }

  public updateCache(context: {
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
  }) {
    this.analysisCache.updateCache(context);
  }

  public getCache() {
    return this.analysisCache.getCache();
  }
}
