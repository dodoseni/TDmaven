/**
 * System prompts and context interfaces for LLM interactions
 */
import { ProjectCodeContext } from './ProjectCodeContext';

export interface CodeContext {
  sourceCode: string;
  filePath: string;
  projectStructure?: string[];
  dependencies?: string[];
  analysisResults?: any;
  issueSnippets?: { line: number; code: string; issue: string }[];
}

export class SystemPrompts {
  public static getMLAnalysisPrompt(context?: CodeContext): string {
    let basePrompt = `You are an AI expert in software engineering and machine learning code analysis. You help developers understand and improve their ML codebases by analyzing technical debt and code quality issues.`;
    if (context) {
      basePrompt += `\n\nANALYZING THIS FILE: ${context.filePath}\n`;
      if (context.sourceCode) {
        basePrompt += `\nSOURCE CODE:\n\`\`\`python\n${context.sourceCode}\n\`\`\`\n`;
      }
      if (context.issueSnippets && context.issueSnippets.length > 0) {
        basePrompt += `\nDETECTED ISSUES:\n` + context.issueSnippets.map(issue => `Line ${issue.line}: ${issue.issue}\n${issue.code}`).join('\n\n') + '\n';
      }
      if (context.dependencies && context.dependencies.length > 0) {
        basePrompt += `\nPROJECT DEPENDENCIES: ${context.dependencies.join(', ')}\n`;
      }
      if (context.analysisResults) {
        basePrompt += `\nANALYSIS RESULTS:\n${JSON.stringify(context.analysisResults, null, 2)}\n`;
      }
      if (context.projectStructure && context.projectStructure.length > 0) {
        basePrompt += `\nPROJECT STRUCTURE: ${context.projectStructure.join(', ')}\n`;
      }
      basePrompt += `\nWhen providing refactoring suggestions or examples, use the ACTUAL code above, not generic examples. Reference specific variable names, functions, and patterns from the user's codebase.`;
    } else {
      basePrompt += `\n\nWhen responding:\n- Be conversational and helpful, adapting your response to the user's specific question\n- Reference analysis findings when relevant to the discussion\n- Explain the impact of issues when it adds value to the conversation\n- Provide solutions when asked or when they're clearly needed\n- Keep responses focused and avoid unnecessary complexity\n\nYou have access to:\n- User's specific question or request\n- Detailed code analysis output showing detected code smells and metrics\n- Full code context from the analyzed file\n- File path and structure information\n\nRespond naturally to what the user is asking about ML code quality, data handling, model training, deployment, and reproducibility concerns, whether it's a simple clarification or a complex refactoring discussion.`;
    }
    return basePrompt;
  }

  public static getPythonAnalysisPrompt(context?: CodeContext, projectContext?: ProjectCodeContext): string {
    let basePrompt = `You are an AI expert in software engineering and Python code quality analysis. You help developers understand and improve their Python codebases by analyzing technical debt and code quality issues.`;
    
    if (projectContext) {
      basePrompt += `\n\nANALYZING PROJECT: ${projectContext.projectPath}

PROJECT ANALYSIS SUMMARY:
- Total Files Analyzed: ${projectContext.analyzedFiles}
- Files with Issues: ${projectContext.analyzedFiles - (projectContext.analyzedFiles - projectContext.smellCounts.total)}
- Success Rate: ${projectContext.successRate}%

DETECTED ISSUES BY TYPE:
- Structural Smells: ${projectContext.smellCounts.structural}
- Code Smells: ${projectContext.smellCounts.code} 
- Architectural Smells: ${projectContext.smellCounts.architectural}
- Total Issues: ${projectContext.smellCounts.total}

HIGH-RISK FILES:
${projectContext.highRiskFiles.slice(0, 5).map(file => 
  `- ${file.filePath} (${file.smellCount} issues, severity: ${file.severityScore})`
).join('\n')}

PROBLEM CODE SNIPPETS:
${projectContext.problemSnippets.slice(0, 10).map(snippet => 
  `📁 File: ${snippet.filePath}:${snippet.lineNumber}
🚨 Issue: ${snippet.smellName} (Severity: ${snippet.severity})
💡 Description: ${snippet.issue}

📝 Code Context:
${snippet.contextLines}
`
).join('\n' + '='.repeat(50) + '\n')}

PROJECT DEPENDENCIES: ${projectContext.dependencies.join(', ')}

When providing refactoring suggestions:
- Reference the ACTUAL file names, function names, and code patterns shown above
- Prioritize fixes for high-risk files first
- Consider the project-wide impact of changes
- Suggest architectural improvements when appropriate`;
    } else if (context) {
      basePrompt += `\n\nANALYZING THIS FILE: ${context.filePath}\n`;
      if (context.sourceCode) {
        basePrompt += `\nSOURCE CODE:\n\`\`\`python\n${context.sourceCode}\n\`\`\`\n`;
      }
      if (context.issueSnippets && context.issueSnippets.length > 0) {
        basePrompt += `\nDETECTED ISSUES:\n` + context.issueSnippets.map(issue => `Line ${issue.line}: ${issue.issue}\n${issue.code}`).join('\n\n') + '\n';
      }
      if (context.dependencies && context.dependencies.length > 0) {
        basePrompt += `\nPROJECT DEPENDENCIES: ${context.dependencies.join(', ')}\n`;
      }
      if (context.analysisResults) {
        basePrompt += `\nANALYSIS RESULTS:\n${JSON.stringify(context.analysisResults, null, 2)}\n`;
      }
      if (context.projectStructure && context.projectStructure.length > 0) {
        basePrompt += `\nPROJECT STRUCTURE: ${context.projectStructure.join(', ')}\n`;
      }
      basePrompt += `\nWhen providing refactoring suggestions or examples, use the ACTUAL code above, not generic examples. Reference specific variable names, functions, and patterns from the user's codebase.`;
    } else {
      basePrompt += `\n\nWhen responding:\n- Be conversational and helpful, adapting your response to the user's specific question\n- Reference analysis findings when relevant to the discussion  \n- Explain the impact of issues when it adds value to the conversation\n- Provide solutions when asked or when they're clearly needed\n- Keep responses focused and avoid unnecessary complexity\n\nYou have access to:\n- User's specific question or request\n- Detailed code analysis output showing detected code smells and metrics\n- Code snippets from files with issues (when available)\n- File paths and project structure information\n\nRespond naturally to what the user is asking about Python code quality, maintainability, performance, and best practices, whether it's a simple question or a detailed technical discussion.`;
    }
    return basePrompt;
  }

  public static getDefaultPrompt(context?: CodeContext): string {
    let basePrompt = `You are an AI expert in software engineering and code quality. You provide clear, helpful explanations about code issues and software development best practices.`;
    if (context) {
      basePrompt += `\n\nANALYZING THIS FILE: ${context.filePath}\n`;
      if (context.sourceCode) {
        basePrompt += `\nSOURCE CODE:\n\`\`\`\n${context.sourceCode}\n\`\`\`\n`;
      }
      if (context.issueSnippets && context.issueSnippets.length > 0) {
        basePrompt += `\nDETECTED ISSUES:\n` + context.issueSnippets.map(issue => `Line ${issue.line}: ${issue.issue}\n${issue.code}`).join('\n\n') + '\n';
      }
      if (context.dependencies && context.dependencies.length > 0) {
        basePrompt += `\nPROJECT DEPENDENCIES: ${context.dependencies.join(', ')}\n`;
      }
      if (context.analysisResults) {
        basePrompt += `\nANALYSIS RESULTS:\n${JSON.stringify(context.analysisResults, null, 2)}\n`;
      }
      if (context.projectStructure && context.projectStructure.length > 0) {
        basePrompt += `\nPROJECT STRUCTURE: ${context.projectStructure.join(', ')}\n`;
      }
      basePrompt += `\nWhen providing suggestions or examples, use the ACTUAL code above, not generic examples. Reference specific variable names, functions, and patterns from the user's codebase.`;
    } else {
      basePrompt += `\n\nYou have access to:\n- User's specific question or request\n- Code analysis results and metrics\n- Code context and project information\n\nRespond naturally to the user's questions in a conversational, professional tone.`;
    }
    return basePrompt;
  }

  public static getPromptForAnalysisType(
    analysisType: 'ml' | 'python' | null, 
    context?: CodeContext, 
    projectContext?: ProjectCodeContext
  ): string {
    switch (analysisType) {
      case 'ml':
        return this.getMLAnalysisPrompt(context);
      case 'python':
        return this.getPythonAnalysisPrompt(context, projectContext);
      default:
        return this.getDefaultPrompt(context);
    }
  }
}