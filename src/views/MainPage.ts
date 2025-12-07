import * as vscode from "vscode";
import { getNonce } from "../getNonce";

export class MainSidebarProvider implements vscode.WebviewViewProvider {
  _view?: vscode.WebviewView;
  private currentView: 'main' | 'ml' | 'python' = 'main';

  constructor(private readonly _extensionUri: vscode.Uri) {}

  public resolveWebviewView(webviewView: vscode.WebviewView) {
    this._view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri],
    };

    this.updateView();

    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case 'switchView':
          this.currentView = data.view;
          this.updateView();
          break;
        case 'backToMain':
          this.currentView = 'main';
          this.updateView();
          break;
        // Handle ML and Python analysis messages when in those views
        case 'analyze':
        case 'chatRequest':
          // Forward to appropriate handler based on current view
          if (this.currentView === 'ml') {
            await this.handleMlMessage(data);
          } else if (this.currentView === 'python') {
            await this.handlePythonMessage(data);
          }
          break;
      }
    });
  }

  private updateView() {
    if (this._view) {
      this._view.webview.html = this.getHtmlForCurrentView();
    }
  }

  private getHtmlForCurrentView(): string {
    switch (this.currentView) {
      case 'main':
        return this.getMainViewHtml();
      case 'ml':
        return this.getMlViewHtml();
      case 'python':
        return this.getPythonViewHtml();
      default:
        return this.getMainViewHtml();
    }
  }

  private getMainViewHtml(): string {
    const nonce = getNonce();
    return `<!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Code Analyzer</title>
        <style>
          .analyzer-card {
            border: 1px solid var(--vscode-widget-border);
            border-radius: 4px;
            padding: 16px;
            margin: 8px 0;
            background: var(--vscode-editor-background);
            cursor: pointer;
            transition: background-color 0.2s;
          }
          .analyzer-card:hover {
            background: var(--vscode-list-hoverBackground);
          }
          .card-title {
            font-weight: bold;
            margin-bottom: 8px;
            color: var(--vscode-foreground);
          }
          .card-description {
            color: var(--vscode-descriptionForeground);
            font-size: 0.9em;
          }
        </style>
      </head>
      <body>
        <h1>Code Analyzer</h1>
        <p>Choose your analysis type:</p>
        
        <div class="analyzer-card" onclick="switchView('ml')">
          <div class="card-title">🤖 ML Code Analyzer</div>
          <div class="card-description">
            Analyze machine learning code for ML-specific smells, data pipeline issues, 
            and model management problems.
          </div>
        </div>
        
        <div class="analyzer-card" onclick="switchView('python')">
          <div class="card-title">🐍 Python Code Analyzer</div>
          <div class="card-description">
            Analyze Python projects for code quality issues, structural problems, 
            and general code smells.
          </div>
        </div>

        <script nonce="${nonce}">
          const vscode = acquireVsCodeApi();
          
          function switchView(viewType) {
            vscode.postMessage({
              type: 'switchView',
              view: viewType
            });
          }
        </script>
      </body>
      </html>`;
  }

  private getMlViewHtml(): string {
    const nonce = getNonce();
    return `<!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>ML Code Analyzer</title>
      </head>
      <body>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <h1>🤖 ML Code Analyzer</h1>
          <button onclick="backToMain()" style="padding: 4px 8px;">← Back</button>
        </div>
        
        <p>Analyze ML-specific code patterns and smells</p>
        
        <button id="analyzeCode" style="width: 100%; 
          padding: 8px; 
          margin: 8px 0;
          background-color: var(--vscode-button-background);
          color: var(--vscode-button-foreground);
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-family: var(--vscode-font-family);">
          Analyze Current File
        </button>
        
        <div id="results" style="margin: 16px 0;">
          <h3>Analysis Results:</h3>
          <textarea id="llmOutput" readonly style="width: 100%; 
            height: 150px; 
            margin: 8px 0;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            padding: 8px;
            font-family: var(--vscode-font-family);
            white-space: pre-wrap;
            resize: vertical;"></textarea>
        </div>
        
        <div id="chat">
          <h3>Ask ML Expert:</h3>
          <input type="text" id="inputField" placeholder="Ask about ML code issues..." 
                 style="width: 100%; 
                 padding: 8px; 
                 margin: 4px 0;
                 background-color: var(--vscode-input-background);
                 color: var(--vscode-input-foreground);
                 border: 1px solid var(--vscode-input-border);
                 border-radius: 4px;
                 font-family: var(--vscode-font-family);">
          <button id="llmRequest" style="width: 100%; 
            padding: 8px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-family: var(--vscode-font-family);">Ask Question</button>
          <textarea id="resultoutput" readonly style="width: 100%; 
            height: 200px; 
            margin: 8px 0;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            padding: 8px;
            font-family: var(--vscode-font-family);
            white-space: pre-wrap;
            resize: vertical;"></textarea>
        </div>

        <script nonce="${nonce}">
          const vscode = acquireVsCodeApi();
          
          function backToMain() {
            vscode.postMessage({ type: 'backToMain' });
          }
          
          document.getElementById('analyzeCode').addEventListener('click', () => {
            vscode.postMessage({ 
              type: 'analyze',
              analysisType: 'ml'
            });
          });
          
          document.getElementById('llmRequest').addEventListener('click', () => {
            const input = document.getElementById('inputField').value;
            vscode.postMessage({ 
              type: 'chatRequest', 
              value: input 
            });
          });
          
          // Listen for analysis results
          window.addEventListener('message', (event) => {
            const message = event.data;
            
            if (message.command === 'analysisResult') {
              document.getElementById('llmOutput').value = 
                '[ML Analysis] ' + (message.data || "No analysis results available.");
            }
            if (message.command === 'chatResponse') {
              document.getElementById('resultoutput').value = 
                message.text || "No response from LLM.";
            }
          });
        </script>
      </body>
      </html>`;
  }

  private getPythonViewHtml(): string {
    const nonce = getNonce();
    return `<!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Python Code Analyzer</title>
      </head>
      <body>
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <h1>🐍 Python Code Analyzer</h1>
          <button onclick="backToMain()" style="padding: 4px 8px;">← Back</button>
        </div>
        
        <p>Analyze Python project for code quality issues</p>
        
        <button id="analyzeCode" style="width: 100%; 
          padding: 8px; 
          margin: 8px 0;
          background-color: var(--vscode-button-background);
          color: var(--vscode-button-foreground);
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-family: var(--vscode-font-family);">
          Analyze Project Directory
        </button>
        
        <div id="results" style="margin: 16px 0;">
          <h3>Analysis Results:</h3>
          <textarea id="llmOutput" readonly style="width: 100%; 
            height: 150px; 
            margin: 8px 0;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            padding: 8px;
            font-family: var(--vscode-font-family);
            white-space: pre-wrap;
            resize: vertical;"></textarea>
        </div>
        
        <div id="chat">
          <h3>Ask Python Expert:</h3>
          <input type="text" id="inputField" placeholder="Ask about Python code issues..." 
                 style="width: 100%; 
                 padding: 8px; 
                 margin: 4px 0;
                 background-color: var(--vscode-input-background);
                 color: var(--vscode-input-foreground);
                 border: 1px solid var(--vscode-input-border);
                 border-radius: 4px;
                 font-family: var(--vscode-font-family);">
          <button id="llmRequest" style="width: 100%; 
            padding: 8px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-family: var(--vscode-font-family);">Ask Question</button>
          <textarea id="resultoutput" readonly style="width: 100%; 
            height: 200px; 
            margin: 8px 0;
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            padding: 8px;
            font-family: var(--vscode-font-family);
            white-space: pre-wrap;
            resize: vertical;"></textarea>
        </div>

        <script nonce="${nonce}">
          const vscode = acquireVsCodeApi();
          
          function backToMain() {
            vscode.postMessage({ type: 'backToMain' });
          }
          
          document.getElementById('analyzeCode').addEventListener('click', () => {
            vscode.postMessage({ 
              type: 'analyze',
              analysisType: 'python'
            });
          });
          
          document.getElementById('llmRequest').addEventListener('click', () => {
            const input = document.getElementById('inputField').value;
            vscode.postMessage({ 
              type: 'chatRequest', 
              value: input 
            });
          });
          
          // Listen for analysis results
          window.addEventListener('message', (event) => {
            const message = event.data;
            
            if (message.command === 'analysisResult') {
              document.getElementById('llmOutput').value = 
                '[Python Analysis] ' + (message.data || "No analysis results available.");
            }
            if (message.command === 'chatResponse') {
              document.getElementById('resultoutput').value = 
                message.text || "No response from LLM.";
            }
          });
        </script>
      </body>
      </html>`;
  }

  // Add your existing ML and Python analysis logic here
  private async handleMlMessage(data: any) {
    // Copy ML analysis logic from your current SidebarProvider
  }

  private async handlePythonMessage(data: any) {
    // Copy Python analysis logic from your current SidebarProvider  
  }
}