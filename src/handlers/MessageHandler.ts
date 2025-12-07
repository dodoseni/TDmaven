/**
 * Handles all webview messages - analysis requests, LLM interactions, file operations
 */
import * as vscode from "vscode";
import { SessionManager, ChatMessage } from "../session/SessionManager";
import { LLMClientManager } from "../llm/LLMClientManager";
import { AnalysisCache, AnalysisCacheContext } from "../cache/AnalysisCache";
import { SystemPrompts } from "../prompts/SystemPrompts";
import { ProjectCodeContextBuilder } from "../prompts/ProjectCodeContext";
import { runMlScript } from "../processes/ml_process_bundled";
import { runCodeQualityScript } from "../processes/python_process_bundled";
import { formatCsvContent } from "../mlCSVparser";
import { formatPyCsvContent } from "../pyCSVparser";
import * as fs from 'fs';
import * as path from 'path';

export class MessageHandler {
  
  constructor(
    private sessionManager: SessionManager,
    private llmManager: LLMClientManager,
    private analysisCache: AnalysisCache
  ) {}

  public async handleMessage(
    data: any, 
    webview: vscode.Webview, 
    llmAbortController: AbortController | null,
    setAbortController: (controller: AbortController | null) => void
  ): Promise<void> {
    
    switch (data.type || data.command) {
      case "resetSession":
        await this.handleResetSession(webview, llmAbortController, setAbortController);
        break;
      case "requestChatHistory":
        await this.handleChatHistory(webview);
        break;
      case 'cancelLLMRequest':
        this.handleCancelLLM(llmAbortController, setAbortController);
        break;
      case "onInfo":
        if (data.value) vscode.window.showInformationMessage(data.value);
        break;
      case "onError":
        if (data.value) vscode.window.showErrorMessage(data.value);
        break;
      case 'analyze':
        await this.handleAnalysis(data, webview);
        break;
      case 'downloadReport':
        await this.handleDownloadReport();
        break;
      case 'chatRequest':
        await this.handleChatRequest(data, webview, setAbortController);
        break;
    }
  }

  private async handleResetSession(
    webview: vscode.Webview, 
    llmAbortController: AbortController | null,
    setAbortController: (controller: AbortController | null) => void
  ): Promise<void> {
    if (llmAbortController) {
      try { llmAbortController.abort(); } catch {}
      setAbortController(null);
    }
    const confirmation = await vscode.window.showWarningMessage(
      'Reset chat session? This will clear all chat history.',
      'Reset',
      'Cancel'
    );
    
    if (confirmation === 'Reset') {
      await this.sessionManager.resetSession();
      await this.analysisCache.clearCache();
      webview.postMessage({ command: 'hideSessionInfo' });
      webview.postMessage({ command: 'clearChat' });
      webview.postMessage({ command: 'cancelVisuals' });
      
      vscode.window.showInformationMessage('Session reset successfully');
    }
  }

  private async handleChatHistory(webview: vscode.Webview): Promise<void> {
    console.log('Chat history requested');
    const session = this.sessionManager.getCurrentSession();
    if (session && session.messages.length > 0) {
      console.log('Sending chat history with', session.messages.length, 'messages');
      webview.postMessage({
        command: 'chatHistory',
        messages: session.messages
      });
    } else {
      console.log('No chat history available');
      webview.postMessage({
        command: 'chatHistory',
        messages: []
      });
    }
  }

  private handleCancelLLM(
    llmAbortController: AbortController | null,
    setAbortController: (controller: AbortController | null) => void
  ): void {
    if (llmAbortController) {
      try { llmAbortController.abort(); } catch {}
      setAbortController(null);
      vscode.window.showInformationMessage('LLM response cancelled');
    }
  }

  private async handleAnalysis(data: any, webview: vscode.Webview): Promise<void> {
    const analysisType = data.analysisType || 'ml';
    let analyzedPath: string | undefined;
    
    try {
      this.sessionManager.updateSessionAnalysisType(analysisType);
      
      let analysisResult;
      let smellNames: string[] = [];
      let codeSnippets: string | undefined;
      let originalFiles: { csvPath?: string; txtPath?: string; } | undefined;
      
      if (analysisType === 'ml') {
        const activeFile = vscode.window.activeTextEditor?.document.uri.fsPath;
        if (!activeFile) {
          throw new Error('Please open a file to analyze');
        }
        analyzedPath = activeFile;
        
        analysisResult = await runMlScript(activeFile);
        if (analysisResult.csvFilePath && fs.existsSync(analysisResult.csvFilePath)) {
          const csvContent = fs.readFileSync(analysisResult.csvFilePath, 'utf8');
          const { formattedText, smellNames: detectedSmells } = formatCsvContent(csvContent);
          
          const cacheContext: AnalysisCacheContext = {
            filePath: activeFile,
            csvSummary: formattedText,
            csvFiltered: formattedText,
            codeContent: fs.readFileSync(activeFile, 'utf8'),
            analysisType: 'ml',
            smellNames: detectedSmells,
            originalFiles: {
              csvPath: analysisResult.csvFilePath,
              txtPath: analysisResult.txtFilePath
            }
          };
          
          this.analysisCache.updateCache(cacheContext);
          smellNames = detectedSmells;
          originalFiles = cacheContext.originalFiles;
          
          this.sessionManager.updateSessionFilePath(activeFile);
          webview.postMessage({
            command: 'analysisResult',
            data: formattedText,
            smells: detectedSmells,
            analysisType: 'ml',
            filePath: activeFile
          });
          
          console.log('ML analysis completed successfully');
        } else {
          throw new Error('Analysis failed: No CSV output generated');
        }
      } else if (analysisType === 'python') {
        const folderUri = await vscode.window.showOpenDialog({
          canSelectFolders: true,
          canSelectFiles: false,
          canSelectMany: false,
          openLabel: 'Select Project Directory to Analyze',
          title: 'Python Code Quality Analysis - Select Project Directory'
        });
        
        if (!folderUri || folderUri.length === 0) {
          throw new Error('Please select a project directory to analyze');
        }
        
        const selectedDirectory = folderUri[0].fsPath;
        analyzedPath = selectedDirectory;
        analysisResult = await runCodeQualityScript(selectedDirectory);
        if (analysisResult.csvFilePath && fs.existsSync(analysisResult.csvFilePath)) {
          const csvContent = fs.readFileSync(analysisResult.csvFilePath, 'utf8');
          const { formattedText, smellNames: detectedSmells, codeSnippets: pyCodeSnippets } = formatPyCsvContent(csvContent, analysisResult.processOutput, selectedDirectory);
          
          const cacheContext: AnalysisCacheContext = {
            filePath: selectedDirectory,
            csvSummary: formattedText,
            csvFiltered: formattedText,
            codeContent: `Project Directory: ${selectedDirectory}`,
            analysisType: 'python',
            codeSnippets: pyCodeSnippets,
            smellNames: detectedSmells,
            originalFiles: {
              csvPath: analysisResult.csvFilePath,
              txtPath: analysisResult.txtFilePath
            }
          };
          
          this.analysisCache.updateCache(cacheContext);
          smellNames = detectedSmells;
          codeSnippets = pyCodeSnippets;
          originalFiles = cacheContext.originalFiles;
          
          this.sessionManager.updateSessionFilePath(selectedDirectory);
          
          const displayData = formattedText + (pyCodeSnippets ? `\\n\\n${pyCodeSnippets}` : '');
          webview.postMessage({
            command: 'analysisResult',
            data: displayData,
            smells: detectedSmells,
            analysisType: 'python',
            filePath: selectedDirectory
          });
          
          console.log('Python analysis completed successfully');
        } else {
          throw new Error('Analysis failed: No CSV output generated');
        }
      }
      
      const sessionInfo = this.sessionManager.getSessionInfo();
      if (sessionInfo) {
        webview.postMessage({
          command: 'sessionInfo',
          ...sessionInfo
        });
      }
      
    } catch (error: any) {
      console.error('Analysis error:', error);
      const errorMessage = `Analysis failed: ${error.message || error}`;
      
      webview.postMessage({
        command: 'analysisResult',
        data: errorMessage,
        smells: [],
        analysisType: analysisType,
        filePath: analyzedPath
      });
      
      vscode.window.showErrorMessage(errorMessage);
    }
  }

  private async handleDownloadReport(): Promise<void> {
    const cachedContext = this.analysisCache.getCache();
    if (!cachedContext?.originalFiles) {
      vscode.window.showWarningMessage('No analysis reports available for download.');
      return;
    }
    
    const { csvPath, txtPath } = cachedContext.originalFiles;
    
    if (csvPath && fs.existsSync(csvPath)) {
      const csvUri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '', 'analysis_report.csv')),
        filters: {
          'CSV Files': ['csv'],
          'All Files': ['*']
        }
      });
      
      if (csvUri) {
        try {
          fs.copyFileSync(csvPath, csvUri.fsPath);
          vscode.window.showInformationMessage(`CSV report saved to: ${csvUri.fsPath}`);
        } catch (error) {
          vscode.window.showErrorMessage(`Failed to save CSV report: ${error}`);
        }
      }
    }
    
    if (txtPath && fs.existsSync(txtPath)) {
      const txtUri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '', 'analysis_report.txt')),
        filters: {
          'Text Files': ['txt'],
          'All Files': ['*']
        }
      });
      
      if (txtUri) {
        try {
          fs.copyFileSync(txtPath, txtUri.fsPath);
          vscode.window.showInformationMessage(`TXT report saved to: ${txtUri.fsPath}`);
        } catch (error) {
          vscode.window.showErrorMessage(`Failed to save TXT report: ${error}`);
        }
      }
    }
  }

  private async handleChatRequest(
    data: any, 
    webview: vscode.Webview, 
    setAbortController: (controller: AbortController | null) => void
  ): Promise<void> {
    const inputText = data.value?.trim();
    const llmProvider = data.llmProvider || 'local';
    
    if (!inputText) {
      return;
    }
    
    try {
      await this.sessionManager.addMessage('user', inputText);
      const conversationMessages: ChatMessage[] = [];
      const session = this.sessionManager.getCurrentSession();
      if (session && session.messages.length > 1) {
        conversationMessages.push(...session.messages.slice(0, -1));
      }
      
      conversationMessages.push({ role: 'user', content: inputText, timestamp: Date.now() });
      const cachedContext = this.analysisCache.getCache();
      let customSystemPrompt: string | undefined;
      let contextualPrompt = inputText;
      
      if (cachedContext) {
        const isPython = cachedContext.analysisType === 'python';
        
        if (isPython && cachedContext.codeSnippets) {
          try {
            const analysisData = cachedContext.csvSummary + `\n\nACTUAL CODE SNIPPETS FROM ANALYZED FILES:\n${cachedContext.codeSnippets}`;
            customSystemPrompt = SystemPrompts.getPythonAnalysisPrompt() + `

PROJECT ANALYSIS WITH CODE SNIPPETS:
${analysisData}

The code snippets above show the EXACT code from your project files where issues were detected. When providing refactoring suggestions:
- Reference the ACTUAL variable names, function names, and code patterns shown above
- Use the specific line numbers and file paths provided
- Suggest changes to the real code, not generic examples`;
            
            contextualPrompt = inputText;
          } catch (error) {
            console.error('Error building project context:', error);
            const analysisData = cachedContext.csvSummary + `\n\nCode Snippets:\n${cachedContext.codeSnippets}`;
            contextualPrompt = `Analysis Context:\n${analysisData}\n\nCode Context:\n${cachedContext.codeContent}\n\nUser Question:\n${inputText}`;
          }
        } else {
          const analysisData = cachedContext.csvSummary;
          contextualPrompt = `Analysis Context:\n${analysisData}\n\nCode Context:\n${cachedContext.codeContent}\n\nUser Question:\n${inputText}`;
        }
      }
      
      const abortController = new AbortController();
      setAbortController(abortController);
      const llmMessages = conversationMessages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));
      
      if (llmMessages.length > 0) {
        llmMessages[llmMessages.length - 1].content = contextualPrompt;
      }
      
      let fullResponse = '';
      await this.llmManager.streamLLMResponse(
        llmProvider,
        llmMessages,
        cachedContext?.analysisType || null,
        abortController.signal,
        (chunk: string) => {
          fullResponse += chunk;
          webview.postMessage({
            command: 'chatResponse',
            text: fullResponse
          });
        },
        async () => {
          await this.sessionManager.addMessage('assistant', fullResponse);
          setAbortController(null);
          webview.postMessage({
            command: 'refreshChatHistoryIfVisible'
          });
          
          console.log('LLM response completed');
        },
        (error: string) => {
          webview.postMessage({
            command: 'chatResponse',
            text: `Error: ${error}`
          });
          
          setAbortController(null);
          
          console.error('LLM response error:', error);
        },
        customSystemPrompt
      );
      
    } catch (error: any) {
      console.error('Chat request error:', error);
      const errorMessage = error.message?.includes('cancelled') || error.message?.includes('aborted')
        ? 'Response cancelled by user'
        : `Error: ${error.message || 'Unknown error occurred'}`;
      
      webview.postMessage({
        command: 'chatResponse',
        text: errorMessage
      });
      
      setAbortController(null);
    }
  }
}