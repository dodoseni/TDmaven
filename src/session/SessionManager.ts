/**
 * Manages chat sessions and conversation history for LLM interactions
 */
import * as vscode from "vscode";

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface ChatSession {
  id: string;
  messages: ChatMessage[];
  analysisType: 'ml' | 'python';
  filePath?: string;
  lastUpdated: number;
}

export class SessionManager {
  private currentSession: ChatSession | null = null;
  
  constructor(private context: vscode.ExtensionContext) {
    this.loadCurrentSession();
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public async saveSession(): Promise<void> {
    if (this.currentSession) {
      await this.context.globalState.update('currentSession', this.currentSession);
    }
  }

  private async loadCurrentSession(): Promise<void> {
    const savedSession = this.context.globalState.get<ChatSession>('currentSession');
    if (savedSession) {
      this.currentSession = savedSession;
    }
  }

  public async startNewSession(analysisType: 'ml' | 'python', filePath?: string): Promise<void> {
    this.currentSession = {
      id: this.generateSessionId(),
      messages: [],
      analysisType,
      filePath,
      lastUpdated: Date.now()
    };
    await this.saveSession();
  }

  public async addMessage(role: 'user' | 'assistant', content: string): Promise<void> {
    if (!this.currentSession) {
      await this.startNewSession('ml');
    }
    
    if (this.currentSession) {
      const newMessage: ChatMessage = {
        role,
        content,
        timestamp: Date.now()
      };
      this.currentSession.messages.push(newMessage);
      this.currentSession.lastUpdated = Date.now();
      await this.saveSession();
    }
  }

  public async resetSession(): Promise<void> {
    this.currentSession = null;
    await this.context.globalState.update('currentSession', undefined);
  }

  public getCurrentSession(): ChatSession | null {
    return this.currentSession;
  }

  public getSessionInfo() {
    if (!this.currentSession) {
      return null;
    }
    
    return {
      sessionId: this.currentSession.id,
      messageCount: this.currentSession.messages.length,
      analysisType: this.currentSession.analysisType,
      lastUpdated: new Date(this.currentSession.lastUpdated).toLocaleString(),
      filePath: this.currentSession.filePath
    };
  }

  public getConversationMessages(): ChatMessage[] {
    return this.currentSession?.messages || [];
  }

  public hasSession(): boolean {
    return this.currentSession !== null && this.currentSession.messages.length > 0;
  }

  public updateSessionAnalysisType(analysisType: 'ml' | 'python'): void {
    if (this.currentSession) {
      this.currentSession.analysisType = analysisType;
      this.currentSession.lastUpdated = Date.now();
      this.saveSession();
    }
  }

  public updateSessionFilePath(filePath: string): void {
    if (this.currentSession) {
      this.currentSession.filePath = filePath;
      this.currentSession.lastUpdated = Date.now();
      this.saveSession();
    }
  }
}