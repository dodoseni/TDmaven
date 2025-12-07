/**
 * Generates HTML content and JavaScript for the webview UI
 */
import * as vscode from "vscode";
import { getNonce } from "../getNonce";

export class WebviewHTML {
  constructor(private readonly extensionUri: vscode.Uri) {}

  public getHtmlForWebview(webview: vscode.Webview): string {
    const path = require("path");
    const styleResetUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(this.extensionUri.fsPath, "media", "reset.css"))
    );
    const styleVSCodeUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(this.extensionUri.fsPath, "media", "vscode.css"))
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.file(path.join(this.extensionUri.fsPath, 'media', 'filter.js'))
    );

    const nonce = getNonce();

    return `<!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta http-equiv="Content-Security-Policy" content=" img-src https: data:; style-src 'unsafe-inline' ${webview.cspSource}; script-src 'nonce-${nonce}';">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <link href="${styleResetUri}" rel="stylesheet">
          <link href="${styleVSCodeUri}" rel="stylesheet">
        </head>
        <body>
          ${this.getMainHTML()}
          ${this.getJavaScript(nonce)}
          <script nonce="${nonce}" src="${scriptUri}"></script>
        </body>
        </html>`;
  }

  private getMainHTML(): string {
    return `
          <!-- Header -->
          <div style="margin-bottom: 16px;">
            <h1 style="margin: 0; color: var(--vscode-foreground);">Code Analyzer</h1>
            <p style="color: var(--vscode-descriptionForeground); margin: 4px 0 0 0; font-size: 0.9em;">
              Analyze your code for ML and Python code smells
            </p>
          </div>

          ${this.getCodeAnalysisSection()}
          ${this.getAnalysisResultsSection()}
          ${this.getChatSection()}
          ${this.getSessionManagementSection()}

          <!-- Additional space at bottom -->
          <div style="height: 20px;"></div>`;
  }

  private getCodeAnalysisSection(): string {
    return `
          <!-- Step 1: Code Analysis Section -->
          <div style="margin-bottom: 20px; padding: 12px; 
            background-color: var(--vscode-editor-background);
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;">
            <h3 style="margin: 0 0 12px 0; color: var(--vscode-foreground); font-size: 1em;">
              📊 Step 1: Run Code Analysis
            </h3>
            
            <label for="llmModel" style="display: block; margin-bottom: 6px; 
              color: var(--vscode-foreground); font-weight: 500;">
              Select Analysis Type:
            </label>
            <select id="llmModel" style="width: 100%; 
              padding: 8px; 
              margin-bottom: 12px;
              background-color: var(--vscode-input-background);
              color: var(--vscode-input-foreground);
              border: 1px solid var(--vscode-input-border);
              border-radius: 4px;
              font-family: var(--vscode-font-family);">
              <option value="ML_analyser">🤖 ML Code Analyzer</option>
              <option value="PY_analyser">🐍 Python Code Analyzer</option>
            </select>
            
            <button id="analyzeCode" style="width: 100%; 
              padding: 10px; 
              background-color: var(--vscode-button-background);
              color: var(--vscode-button-foreground);
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-family: var(--vscode-font-family);
              font-weight: 500;
              font-size: 0.95em;">
              🚀 Start Analysis
            </button>
          </div>`;
  }

  private getAnalysisResultsSection(): string {
    return `
          <!-- Step 2: Analysis Results Section -->
          <div style="margin-bottom: 20px; padding: 12px; 
            background-color: var(--vscode-editor-background);
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;">
            <h3 style="margin: 0 0 12px 0; color: var(--vscode-foreground); font-size: 1em;">
              📋 Step 2: Analysis Results
            </h3>
            
            <!-- File Path Indicator -->
            <div id="filePathIndicator" style="display: none; margin-bottom: 8px; padding: 6px 8px; 
              background-color: var(--vscode-input-background);
              border: 1px solid var(--vscode-input-border);
              border-radius: 4px;
              font-size: 0.8em;
              color: var(--vscode-descriptionForeground);
              word-break: break-all;">
              <span style="font-weight: 500; color: var(--vscode-foreground);">📁 Analyzed:</span>
              <span id="analyzedPath"></span>
            </div>
            
            <div style="position: relative;">
              <textarea id="llmOutput" readonly style="width: 100%; 
                height: 120px;
                white-space: pre-wrap; 
                font-family: var(--vscode-font-family); 
                background-color: var(--vscode-input-background); 
                color: var(--vscode-input-foreground);
                border: 1px solid var(--vscode-input-border);
                border-radius: 4px;
                padding: 8px;
                resize: vertical;
                font-size: 0.85em;"
                placeholder="Analysis results will appear here after running the analyzer..."
              ></textarea>
              
              <!-- Analysis Loading Indicator -->
              <div id="analysisLoader" style="
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                display: none;
                text-align: center;
                z-index: 10;
                background-color: var(--vscode-input-background);
                border-radius: 8px;
                padding: 12px;
                border: 1px solid var(--vscode-input-border);
                box-shadow: 0 2px 8px rgba(0,0,0,0.2);">
                <img src="https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif" 
                  style="width: 48px; height: 48px; border-radius: 6px;" 
                  alt="Analyzing code...">
                <div style="margin-top: 8px; font-size: 0.8em; 
                  color: var(--vscode-descriptionForeground); font-weight: 500;">
                  Analyzing code...
                </div>
              </div>
            </div>

            ${this.getFilterSection()}
            ${this.getDownloadSection()}
          </div>`;
  }

  private getFilterSection(): string {
    return `
            <!-- Filter Section (compact) -->
            <details style="margin-top: 8px;">
              <summary style="cursor: pointer; color: var(--vscode-foreground); 
                font-size: 0.9em; padding: 4px 0;">
                🔍 Filter Results
              </summary>
              <div style="margin-top: 8px;">
                <select id="filterType" style="width: 70%; 
                  padding: 4px; 
                  margin-right: 4px;
                  background-color: var(--vscode-input-background);
                  color: var(--vscode-input-foreground);
                  border: 1px solid var(--vscode-input-border);
                  border-radius: 4px;
                  font-family: var(--vscode-font-family);
                  font-size: 0.85em;">
                  <option value="all">All Code Smells</option>
                </select>
                <button id="applyFilter" style="width: 28%; 
                  padding: 4px; 
                  background-color: var(--vscode-button-secondaryBackground);
                  color: var(--vscode-button-secondaryForeground);
                  border: none;
                  border-radius: 4px;
                  cursor: pointer;
                  font-family: var(--vscode-font-family);
                  font-size: 0.85em;">Apply</button>
              </div>
            </details>`;
  }

  private getDownloadSection(): string {
    return `
            <!-- Download Reports Button -->
            <div style="margin-top: 12px;">
              <button id="downloadReport" disabled style="width: 100%; 
                padding: 8px; 
                background-color: var(--vscode-button-secondaryBackground);
                color: var(--vscode-button-secondaryForeground);
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-family: var(--vscode-font-family);
                font-weight: 500;
                font-size: 0.9em;
                opacity: 0.5;">
                📄 Download Original Reports (CSV & TXT)
              </button>
            </div>`;
  }

  private getChatSection(): string {
    return `
          <!-- Step 3: Chat with AI Section -->
          <div style="margin-bottom: 20px; padding: 12px; 
            background-color: var(--vscode-editor-background);
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;">
            <h3 style="margin: 0 0 12px 0; color: var(--vscode-foreground); font-size: 1em;">
              💬 Step 3: Chat with AI
            </h3>
            
            <!-- LLM Provider Selection -->
            <label for="llmProvider" style="display: block; margin-bottom: 6px; 
              color: var(--vscode-foreground); font-weight: 500;">
              AI Provider:
            </label>
            <select id="llmProvider" style="width: 100%; 
              padding: 8px; 
              margin-bottom: 8px;
              background-color: var(--vscode-input-background);
              color: var(--vscode-input-foreground);
              border: 1px solid var(--vscode-input-border);
              border-radius: 4px;
              font-family: var(--vscode-font-family);">
              <option value="local">🏠 Local (Ollama - deepseek-r1:1.5b)</option>
              <option value="cloud">☁️ Cloud (DeepSeek API)</option>
              <option value="qwen">🟡 Qwen (Alibaba Cloud)</option>
              <option value="claude">🟣 Claude (Anthropic)</option>
            </select>
            
            <textarea id="inputField" placeholder="Ask about the analysis results..." 
              style="width: 100%; 
              padding: 8px; 
              margin-bottom: 8px;
              background-color: var(--vscode-input-background);
              color: var(--vscode-input-foreground);
              border: 1px solid var(--vscode-input-border);
              border-radius: 4px;
              font-family: var(--vscode-font-family);
              font-size: 0.9em;
              line-height: 1.35;
              min-height: 60px;
              resize: vertical;
              white-space: pre-wrap;
              overflow-wrap: break-word;" ></textarea>
            
            <button id="llmRequest" style="width: 100%; 
              padding: 8px; 
              margin-bottom: 8px;
              background-color: var(--vscode-button-background);
              color: var(--vscode-button-foreground);
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-family: var(--vscode-font-family);
              font-weight: 500;">Send</button>
            
            <!-- Subtle cancel button (hidden until streaming) -->
            <button id="cancelLLMBtn" style="display:none; width: 100%; 
              padding: 4px 6px; 
              margin: 0 0 8px 0;
              background: transparent;
              color: var(--vscode-descriptionForeground);
              border: 1px dashed var(--vscode-input-border);
              border-radius: 4px;
              cursor: pointer;
              font-family: var(--vscode-font-family);
              font-size: 0.75em;
              font-weight: 400;" tabindex="-1">⛔ Cancel Generation</button>
            
            <div style="position: relative;">
              <textarea id="resultoutput" readonly style="width: 100%; 
                height: 150px;
                white-space: pre-wrap; 
                font-family: var(--vscode-font-family); 
                background-color: var(--vscode-input-background); 
                color: var(--vscode-input-foreground);
                border: 1px solid var(--vscode-input-border);
                border-radius: 4px;
                padding: 8px;
                resize: vertical;
                font-size: 0.85em;"
                placeholder="AI responses will appear here..."
              ></textarea>
              
              <!-- Typing Cat Loading Indicator -->
              <div id="typingCatLoader" style="
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                display: none;
                text-align: center;
                z-index: 10;
                background-color: var(--vscode-input-background);
                border-radius: 8px;
                padding: 12px;
                border: 1px solid var(--vscode-input-border);
                box-shadow: 0 2px 8px rgba(0,0,0,0.2);">
                <img src="https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif" 
                  style="width: 48px; height: 48px; border-radius: 6px;" 
                  alt="AI is typing...">
                <div style="margin-top: 8px; font-size: 0.8em; 
                  color: var(--vscode-descriptionForeground); font-weight: 500;">
                  AI is thinking...
                </div>
              </div>
            </div>
          </div>`;
  }

  private getSessionManagementSection(): string {
    return `
          <!-- Session Management Section -->
          <div style="margin-bottom: 20px; padding: 12px; 
            background-color: var(--vscode-editor-background);
            border: 1px solid var(--vscode-widget-border);
            border-radius: 6px;">
            <h3 style="margin: 0 0 12px 0; color: var(--vscode-foreground); font-size: 1em;">
              💾 Session Management
            </h3>
            
            <!-- Current Session Info -->
            <div id="currentSessionInfo" style="margin-bottom: 8px; padding: 8px; 
              background-color: var(--vscode-input-background);
              border-radius: 4px;
              font-size: 0.85em;
              color: var(--vscode-descriptionForeground);
              display: none;">
              <div id="sessionDetails"></div>
            </div>
            
            <!-- Session Controls -->
            <div style="display: flex; gap: 8px;">
              <button id="chatHistoryBtn" style="flex: 1; padding: 6px 8px;
                background-color: var(--vscode-button-background);
                color: var(--vscode-button-foreground);
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-family: var(--vscode-font-family);
                font-size: 0.85em;">📜 History</button>
              <button id="resetSessionBtn" style="flex: 1; padding: 6px 8px; 
                background-color: var(--vscode-button-secondaryBackground);
                color: var(--vscode-button-secondaryForeground);
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-family: var(--vscode-font-family);
                font-size: 0.85em;">🗑️ Reset</button>
            </div>
            
            <!-- Chat History Display (hidden by default) -->
            <div id="chatHistory" style="display: none; margin-top: 8px;">
              <div id="chatHistoryContainer" style="max-height: 250px; overflow-y: auto; 
                background-color: var(--vscode-input-background);
                border: 1px solid var(--vscode-input-border);
                border-radius: 4px;
                padding: 8px;">
                <div style="color: var(--vscode-descriptionForeground); text-align: center;">
                  No chat history available
                </div>
              </div>
            </div>
          </div>`;
  }

  private getJavaScript(nonce: string): string {
    return `
      <script nonce="${nonce}">
      let fullAnalysisText = '';
      let availableSmells = [];
      let analysisData = null;

      document.addEventListener("DOMContentLoaded", () => {
        const tsvscode = acquireVsCodeApi();
        const analyzeButton = document.getElementById('analyzeCode');
        const llmRequest = document.getElementById('llmRequest');
        const inputField = document.getElementById('inputField');
        const resultoutput = document.getElementById('resultoutput');
        const llmProvider = document.getElementById('llmProvider');
        const applyFilter = document.getElementById('applyFilter');
        const filterType = document.getElementById('filterType');
        
        const resetSessionBtn = document.getElementById('resetSessionBtn');
        const chatHistoryBtn = document.getElementById('chatHistoryBtn');
        const chatHistory = document.getElementById('chatHistory');
        if (applyFilter && filterType) {
          applyFilter.addEventListener('click', () => {
            applySmellFilter();
          });
        });
        
        if (inputField) {
          inputField.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              if ((e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                llmRequest.click();
              }
            }
          });
        }
        
        const cancelLLMBtn = document.getElementById('cancelLLMBtn');
        if (cancelLLMBtn) {
          cancelLLMBtn.addEventListener('click', () => {
            tsvscode.postMessage({ type: 'cancelLLMRequest' });
            const typingCatLoader = document.getElementById('typingCatLoader');
            if (typingCatLoader) typingCatLoader.style.display = 'none';
          });
        }

        const downloadReportBtn = document.getElementById('downloadReport');
        if (downloadReportBtn) {
          downloadReportBtn.addEventListener('click', () => {
            tsvscode.postMessage({
              type: 'downloadReport'
            });
          });
        }
        
        if (resetSessionBtn) {
          resetSessionBtn.addEventListener('click', () => {
            tsvscode.postMessage({
              type: 'resetSession'
            });
          });
        }
        
        if (chatHistoryBtn) {
          chatHistoryBtn.addEventListener('click', () => {
            const isVisible = chatHistory.style.display !== 'none';
            if (isVisible) {
              chatHistory.style.display = 'none';
              chatHistoryBtn.innerHTML = '📜 History';
            } else {
              tsvscode.postMessage({
                type: 'requestChatHistory'
              });
            }
          });
        }

        try {
          const saved = tsvscode.getState && tsvscode.getState();
          if (saved) {
            console.log('Restoring webview state:', saved);
            fullAnalysisText = saved.fullAnalysisText || '';
            availableSmells = saved.availableSmells || [];
            const llmOutput = document.getElementById('llmOutput');
            if (llmOutput && typeof saved.llmOutput === 'string') {
              llmOutput.value = saved.llmOutput;
              console.log('Restored llmOutput with length:', saved.llmOutput.length);
            }
            if (resultoutput && typeof saved.resultoutput === 'string') {
              resultoutput.value = saved.resultoutput;
              console.log('Restored resultoutput with length:', saved.resultoutput.length);
            }
            if (availableSmells && availableSmells.length > 0) {
              populateSmellFilter(availableSmells);
              console.log('Restored smell filters:', availableSmells.length);
            }
          } else {
            console.log('No saved webview state found');
          }
        } catch (e) {
          console.error('Error restoring webview state:', e);
        }

        const saveCurrentState = () => {
          try {
            const llmOutput = document.getElementById('llmOutput');
            const resultoutput = document.getElementById('resultoutput');
            const state = {
              fullAnalysisText,
              availableSmells,
              llmOutput: llmOutput ? llmOutput.value : '',
              resultoutput: resultoutput ? resultoutput.value : ''
            };
            console.log('Saving webview state:', state);
            tsvscode.setState && tsvscode.setState(state);
          } catch (e) {
            console.error('Error saving webview state:', e);
          }
        };

        document.addEventListener('visibilitychange', saveCurrentState);
        window.addEventListener('beforeunload', saveCurrentState);
        window.addEventListener('pagehide', saveCurrentState);
        
       if (analyzeButton) {
          analyzeButton.addEventListener('click', () => {
            const selectedModel = document.getElementById('llmModel').value;
            let analysisType = 'ml'; // default
            
            if (selectedModel === 'PY_analyser') {
              analysisType = 'python';
            } else if (selectedModel === 'ML_analyser') {
              analysisType = 'ml';
            }
            
            analyzeButton.innerHTML = '⏳ Analyzing...';
            analyzeButton.disabled = true;
            
            const analysisLoader = document.getElementById('analysisLoader');
            const llmOutput = document.getElementById('llmOutput');
            
            if (analysisLoader && llmOutput) {
              llmOutput.value = ''; // Clear previous results
              analysisLoader.style.display = 'block';
            }
            
            fullAnalysisText = '';
            availableSmells = [];
            
            tsvscode.postMessage({
              type: 'analyze',
              analysisType: analysisType
            });
          });
        }

        if (llmRequest) {
          llmRequest.addEventListener('click', () => {
            const inputText = inputField.value.trim();
            if (!inputText) {
              return; // Don't send empty messages
            }
            
            const selectedProvider = llmProvider.value;
            
            const typingCatLoader = document.getElementById('typingCatLoader');
            const resultoutput = document.getElementById('resultoutput');
            
            if (typingCatLoader && resultoutput) {
              resultoutput.value = ''; // Clear previous response
              typingCatLoader.style.display = 'block';
              const cancelBtn = document.getElementById('cancelLLMBtn');
              if (cancelBtn) cancelBtn.style.display = 'block';
            }

            tsvscode.postMessage({
              type: 'chatRequest',
              value: inputText,
              llmProvider: selectedProvider
            });
            
            inputField.value = '';
            inputField.style.height = '60px';
          });
        }
      });
      
      function populateSmellFilter(smells) {
        const filterType = document.getElementById('filterType');
        if (!filterType || !smells || smells.length === 0) {
          return;
        }
        
        filterType.innerHTML = '<option value="all">All Code Smells</option>';
        
        const uniqueSmells = [...new Set(smells)].sort();
        uniqueSmells.forEach(smell => {
          if (smell && smell.trim() !== '') {
            const option = document.createElement('option');
            option.value = smell;
            option.textContent = smell;
            filterType.appendChild(option);
          }
        });
        
        console.log('Populated filter with smells:', uniqueSmells);
      }
      
      function applySmellFilter() {
        const filterType = document.getElementById('filterType');
        const llmOutput = document.getElementById('llmOutput');
        
        if (!filterType || !llmOutput || !fullAnalysisText) {
          console.log('Filter not applicable - missing data');
          return;
        }
        
        const selectedSmell = filterType.value;
        
        if (selectedSmell === 'all') {
          llmOutput.value = fullAnalysisText;
        } else {
          const lines = fullAnalysisText.split('\\n');
          const filteredLines = [];
          let currentSmellSection = '';
          let isInSelectedSmellSection = false;
          
          for (let line of lines) {
            if (line.includes('Smell:') || line.includes('Code Smell:') || line.includes('Type:')) {
              if (line.includes(selectedSmell)) {
                isInSelectedSmellSection = true;
                currentSmellSection = '';
              } else {
                isInSelectedSmellSection = false;
              }
            }
            
            if (isInSelectedSmellSection) {
              filteredLines.push(line);
            }
            
            if (line.includes('---') || line.includes('===')) {
              if (isInSelectedSmellSection) {
                filteredLines.push(''); // Add a blank line for readability
              }
              isInSelectedSmellSection = false;
            }
          }
          
          const filteredText = filteredLines.join('\\n').trim();
          if (filteredText) {
            llmOutput.value = \`[Filtered: \${selectedSmell}]\\n\\n\${filteredText}\`;
          } else {
            llmOutput.value = \`[Filtered: \${selectedSmell}]\\n\\nNo instances of "\${selectedSmell}" found in the analysis results.\`;
          }
        }
        
        console.log('Applied filter for:', selectedSmell);
      }
      
      window.formatMessage = function(message, index) {
        if (!message || !message.role || !message.content) {
          console.warn('Invalid message format:', message);
          return '';
        }
        
        const isUser = message.role === 'user';
        const time = message.timestamp ? new Date(message.timestamp).toLocaleTimeString() : 'Unknown time';
        const bgColor = isUser ? 'var(--vscode-button-background)' : 'var(--vscode-input-background)';
        const textColor = isUser ? 'var(--vscode-button-foreground)' : 'var(--vscode-foreground)';
        
        return \`
          <div style="margin: 8px 0; padding: 8px; border-radius: 6px; 
            background-color: \${bgColor}; color: \${textColor};">
            <div style="font-weight: bold; font-size: 0.8em; margin-bottom: 4px;
              color: \${isUser ? 'var(--vscode-button-foreground)' : 'var(--vscode-descriptionForeground)'};">
              \${isUser ? '👤 You' : '🤖 Assistant'} • \${time}
            </div>
            <div style="white-space: pre-wrap; font-size: 0.85em; line-height: 1.4;">
              \${message.content}
            </div>
          </div>
        \`;
      };

      window.addEventListener('message', (event) => {
        const message = event.data;
        const response = message.text;

        if (message.command === 'sessionInfo') {
          const currentSessionInfo = document.getElementById('currentSessionInfo');
          const sessionDetails = document.getElementById('sessionDetails');
          if (currentSessionInfo && sessionDetails) {
            sessionDetails.innerHTML = \`
              <strong>📊 \${message.analysisType.toUpperCase()}</strong> • \${message.messageCount} messages<br>
              <small>Last updated: \${message.lastUpdated}</small>
            \`;
            currentSessionInfo.style.display = 'block';
          }
        }
        
        if (message.command === 'hideSessionInfo') {
          const currentSessionInfo = document.getElementById('currentSessionInfo');
          if (currentSessionInfo) {
            currentSessionInfo.style.display = 'none';
          }
        }
        
        if (message.command === 'clearChat') {
          const resultoutput = document.getElementById('resultoutput');
          const llmOutput = document.getElementById('llmOutput');
          if (resultoutput) resultoutput.value = '';
          if (llmOutput) llmOutput.value = '';
          
          try {
            const tsvscode = acquireVsCodeApi();
            fullAnalysisText = '';
            availableSmells = [];
            console.log('Clearing webview state');
            tsvscode.setState && tsvscode.setState({
              fullAnalysisText: '',
              availableSmells: [],
              llmOutput: '',
              resultoutput: ''
            });
            
            const filterType = document.getElementById('filterType');
            if (filterType) {
              filterType.innerHTML = '<option value="all">All Code Smells</option>';
            }
            
            const downloadBtn = document.getElementById('downloadReport');
            if (downloadBtn) {
              downloadBtn.disabled = true;
              downloadBtn.style.opacity = '0.5';
            }
          } catch (e) {
            console.error('Error clearing webview state:', e);
          }
        }
        
        if (message.command === 'chatHistory') {
          const chatHistory = document.getElementById('chatHistory');
          const chatHistoryContainer = document.getElementById('chatHistoryContainer');
          const chatHistoryBtn = document.getElementById('chatHistoryBtn');
          
          console.log('Received chat history with messages:', message.messages);
          
          if (chatHistory && chatHistoryContainer && chatHistoryBtn) {
            if (message.messages && message.messages.length > 0) {
              chatHistoryContainer.innerHTML = '';
              
              const messagesHtml = message.messages
                .map((msg, index) => {
                  console.log('Formatting message:', index, msg);
                  return window.formatMessage(msg, index);
                })
                .join('');
              
              chatHistoryContainer.innerHTML = messagesHtml;
              
              setTimeout(() => {
                chatHistoryContainer.scrollTop = chatHistoryContainer.scrollHeight;
              }, 100);
            } else {
              chatHistoryContainer.innerHTML = \`
                <div style="color: var(--vscode-descriptionForeground); text-align: center; padding: 16px;">
                  No chat history available. Start a conversation!
                </div>
              \`;
            }
            chatHistory.style.display = 'block';
            chatHistoryBtn.innerHTML = '📜 Hide';
          }
        }
        
        if (message.command === 'refreshChatHistoryIfVisible') {
          const chatHistory = document.getElementById('chatHistory');
          if (chatHistory && chatHistory.style.display !== 'none') {
            const tsvscode = acquireVsCodeApi();
            tsvscode.postMessage({
              type: 'requestChatHistory'
            });
          }
        }

        if (message.command === 'analysisResult') {
          const llmOutput = document.getElementById('llmOutput');
          const analyzeButton = document.getElementById('analyzeCode');
          const analysisLoader = document.getElementById('analysisLoader');
          const filePathIndicator = document.getElementById('filePathIndicator');
          const analyzedPath = document.getElementById('analyzedPath');
          const analysisType = message.analysisType || 'unknown';
          const prefix = analysisType === 'ml' ? '[ML Analysis] ' : analysisType === 'python' ? '[Python Analysis] ' : '[Analysis] ';
          
          if (analysisLoader) {
            analysisLoader.style.display = 'none';
          }
          
          if (message.filePath && filePathIndicator && analyzedPath) {
            const pathType = analysisType === 'python' ? 'Directory' : 'File';
            analyzedPath.textContent = message.filePath;
            filePathIndicator.style.display = 'block';
            
            const fileIndicatorLabel = filePathIndicator.querySelector('span:first-child');
            if (fileIndicatorLabel) {
              fileIndicatorLabel.innerHTML = analysisType === 'python' 
                ? '📁 Analyzed Directory:' 
                : '📄 Analyzed File:';
            }
          }
          
          if (llmOutput) {
            const analysisText = prefix + (message.data || "No analysis results available.");
            llmOutput.value = analysisText;
            
            fullAnalysisText = analysisText;
            
            if (message.smells && message.smells.length > 0) {
              availableSmells = message.smells;
              populateSmellFilter(message.smells);
              console.log('Analysis complete. Available smells:', message.smells);
            } else {
              console.log('No smells found in analysis results');
            }

            const downloadBtn = document.getElementById('downloadReport');
            if (downloadBtn) {
              downloadBtn.disabled = false;
              downloadBtn.style.opacity = '1';
            }

            try {
              const tsvscode = acquireVsCodeApi();
              const resultoutput = document.getElementById('resultoutput');
              const state = {
                fullAnalysisText,
                availableSmells,
                llmOutput: llmOutput.value,
                resultoutput: resultoutput ? resultoutput.value : ''
              };
              console.log('Persisting analysis state:', state);
              tsvscode.setState && tsvscode.setState(state);
            } catch (e) {
              console.error('Error persisting analysis state:', e);
            }
          }
          
          if (analyzeButton) {
            analyzeButton.innerHTML = '🚀 Start Analysis';
            analyzeButton.disabled = false;
          }
        }
        
        if (message.command === 'chatResponse') {
          const resultoutput = document.getElementById('resultoutput');
          const typingCatLoader = document.getElementById('typingCatLoader');
          
          if (typingCatLoader) {
            typingCatLoader.style.display = 'none';
            const cancelBtn = document.getElementById('cancelLLMBtn');
            if (cancelBtn) cancelBtn.style.display = 'none';
          }
          
          if (resultoutput) {
            resultoutput.value = response || "No response from LLM.";
            try {
              const tsvscode = acquireVsCodeApi();
              const llmOutput = document.getElementById('llmOutput');
              const state = {
                fullAnalysisText,
                availableSmells,
                llmOutput: llmOutput ? llmOutput.value : '',
                resultoutput: resultoutput.value
              };
              console.log('Persisting chat state:', state);
              tsvscode.setState && tsvscode.setState(state);
            } catch (e) {
              console.error('Error persisting chat state:', e);
            }
          }
        }
        if (message.command === 'cancelVisuals') {
          const typingCatLoader = document.getElementById('typingCatLoader');
          if (typingCatLoader) typingCatLoader.style.display = 'none';
          const cancelBtn = document.getElementById('cancelLLMBtn');
          if (cancelBtn) cancelBtn.style.display = 'none';
        }
      });
    </script>`;
  }
}
