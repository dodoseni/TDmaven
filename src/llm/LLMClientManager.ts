/**
 * Manages LLM clients for multiple providers - local Ollama, OpenAI, DeepSeek, Qwen, Claude
 */
import * as vscode from "vscode";
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import ollama from 'ollama';
import { SystemPrompts } from '../prompts/SystemPrompts';

export class LLMClientManager {
  
  private getApiKey(keyName: string): string {
    const config = vscode.workspace.getConfiguration('codeanalyzer');
    const apiKey = config.get<string>(keyName);
    
    if (!apiKey || apiKey.trim() === '') {
      console.warn(`${keyName} not configured in VS Code settings.`);
      return '';
    }
    return apiKey;
  }

  public createDeepSeekClient(): OpenAI | null {
    const apiKey = this.getApiKey('deepseekApiKey');
    if (!apiKey) {
      console.warn('DeepSeek API key not available. Please add your API key to VS Code settings.');
      return null;
    }
    
    return new OpenAI({
      baseURL: 'https://api.deepseek.com',
      apiKey: apiKey
    });
  }

  public createQwenClient(): OpenAI | null {
    const apiKey = this.getApiKey('qwenApiKey');
    if (!apiKey) {
      console.warn('Qwen API key not available. Please add your API key to VS Code settings.');
      return null;
    }
    
    return new OpenAI({
      baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      apiKey: apiKey
    });
  }

  public createClaudeClient(): Anthropic | null {
    const apiKey = this.getApiKey('claudeApiKey');
    if (!apiKey) {
      console.warn('Claude API key not available. Please add your API key to VS Code settings.');
      return null;
    }
    
    return new Anthropic({
      apiKey: apiKey
    });
  }

  public async streamLLMResponse(
    provider: string, 
    messages: any[], 
    analysisType: 'ml' | 'python' | null, 
    abortSignal: AbortSignal,
    onChunk: (chunk: string) => void,
    onComplete: () => void,
    onError: (error: string) => void,
    customSystemPrompt?: string
  ): Promise<void> {
    
    const systemPrompt = customSystemPrompt || SystemPrompts.getPromptForAnalysisType(analysisType);
    
    try {
      switch (provider) {
        case 'cloud': {
          await this.handleDeepSeekStream(messages, systemPrompt, abortSignal, onChunk, onComplete, onError);
          break;
        }

        case 'qwen': {
          await this.handleQwenStream(messages, systemPrompt, abortSignal, onChunk, onComplete, onError);
          break;
        }

        case 'claude': {
          await this.handleClaudeStream(messages, systemPrompt, abortSignal, onChunk, onComplete, onError);
          break;
        }

        case 'local':
        default: {
          await this.handleOllamaStream(messages, systemPrompt, abortSignal, onChunk, onComplete, onError);
          break;
        }
      }
    } catch (error: any) {
      if (error.message?.includes('User cancelled') || error.name === 'AbortError') {
        onError('Response cancelled by user');
      } else {
        console.error('LLM streaming error:', error);
        onError(`Error: ${error.message || 'Unknown error occurred'}`);
      }
    }
  }

  private async handleDeepSeekStream(
    messages: any[], 
    systemPrompt: string, 
    abortSignal: AbortSignal, 
    onChunk: (chunk: string) => void, 
    onComplete: () => void, 
    onError: (error: string) => void
  ): Promise<void> {
    const client = this.createDeepSeekClient();
    if (!client) {
      onError('DeepSeek client not available');
      return;
    }
    
    const stream = await client.chat.completions.create({
      model: "deepseek-chat",
      messages: [{ role: "system", content: systemPrompt }, ...messages],
      stream: true
    });

    for await (const chunk of stream) {
      if (abortSignal.aborted) throw new Error('User cancelled');
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) onChunk(content);
    }
    onComplete();
  }

  private async handleQwenStream(
    messages: any[], 
    systemPrompt: string, 
    abortSignal: AbortSignal, 
    onChunk: (chunk: string) => void, 
    onComplete: () => void, 
    onError: (error: string) => void
  ): Promise<void> {
    const client = this.createQwenClient();
    if (!client) {
      onError('Qwen client not available');
      return;
    }
    
    const stream = await client.chat.completions.create({
      model: "qwen-turbo",
      messages: [{ role: "system", content: systemPrompt }, ...messages],
      stream: true
    });

    for await (const chunk of stream) {
      if (abortSignal.aborted) throw new Error('User cancelled');
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) onChunk(content);
    }
    onComplete();
  }

  private async handleClaudeStream(
    messages: any[], 
    systemPrompt: string, 
    abortSignal: AbortSignal, 
    onChunk: (chunk: string) => void, 
    onComplete: () => void, 
    onError: (error: string) => void
  ): Promise<void> {
    const client = this.createClaudeClient();
    if (!client) {
      onError('Claude client not available');
      return;
    }
    
    const stream = client.messages.stream({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 4096,
      system: systemPrompt,
      messages: messages
    });

    for await (const delta of stream) {
      if (abortSignal.aborted) throw new Error('User cancelled');
      if (delta.type === 'content_block_delta' && delta.delta.type === 'text_delta') {
        const content = delta.delta.text || '';
        if (content) onChunk(content);
      }
    }
    onComplete();
  }

  private async handleOllamaStream(
    messages: any[], 
    systemPrompt: string, 
    abortSignal: AbortSignal, 
    onChunk: (chunk: string) => void, 
    onComplete: () => void, 
    onError: (error: string) => void
  ): Promise<void> {
    const streamResponse = await ollama.chat({
      model: "deepseek-r1:1.5b",
      messages: [
        { role: "system", content: systemPrompt },
        ...messages,
        { role: "assistant", content: "" }
      ],
      stream: true
    });

    for await (const part of streamResponse) {
      if (abortSignal.aborted) throw new Error('User cancelled');
      const content = part.message.content.replace(/\<\/?think\>/g, "");
      if (content) onChunk(content);
    }
    onComplete();
  }
}