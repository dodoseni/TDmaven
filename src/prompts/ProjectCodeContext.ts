/**
 * Context builder for project-wide analysis - aggregates code snippets and statistics
 */
export interface ProjectCodeContext {
  projectPath: string;
  totalFiles: number;
  analyzedFiles: number;
  filesWithErrors: number;
  successRate: number;
  
  analysisResults: {
    structuralSmells: ProjectSmell[];
    codeSmells: ProjectSmell[];
    architecturalSmells: ProjectSmell[];
  };
  
  projectStructure: string[];  // List of all analyzed files
  dependencies: string[];      // Project dependencies (from requirements.txt, package.json, etc.)
  
  problemSnippets: ProblemSnippet[];
  
  smellCounts: {
    structural: number;
    code: number;
    architectural: number;
    total: number;
  };
  
  highRiskFiles: FileRiskSummary[];
}

export interface ProjectSmell {
  name: string;
  description: string;
  filePath: string;
  lineNumber: number;
  severity: string;
  type: 'Structural' | 'Code' | 'Architectural';
}

export interface ProblemSnippet {
  filePath: string;
  lineNumber: number;
  codeLines: string;
  smellName: string;
  issue: string;
  contextLines: string; // The actual code snippet with surrounding lines
  severity: string;
}

export interface FileRiskSummary {
  filePath: string;
  smellCount: number;
  severityScore: number;
  smellTypes: string[];
}

export class ProjectCodeContextBuilder {
  
  static buildFromAnalysis(
    projectPath: string,
    csvContent: string,
    processOutput: string,
    codeSnippets: string
  ): ProjectCodeContext {
    
    const { smellNames, formattedText } = this.parseProjectSmells(csvContent);
    
    const stats = this.extractProjectStats(processOutput);
    
    const problemSnippets = this.buildProblemSnippets(codeSnippets, csvContent);
    
    const highRiskFiles = this.identifyHighRiskFiles(csvContent);
    
    return {
      projectPath,
      totalFiles: stats.totalFiles,
      analyzedFiles: stats.analyzedFiles,
      filesWithErrors: stats.filesWithErrors,
      successRate: stats.successRate,
      
      analysisResults: this.categorizeSmells(csvContent),
      
      projectStructure: this.extractProjectFiles(csvContent),
      dependencies: this.extractDependencies(projectPath),
      
      problemSnippets,
      
      smellCounts: this.calculateSmellCounts(csvContent),
      
      highRiskFiles
    };
  }
  
  private static parseProjectSmells(csvContent: string) {
    return { smellNames: [], formattedText: '' };
  }
  
  private static extractProjectStats(processOutput: string) {
    const filesAnalyzedMatch = processOutput.match(/Files analyzed: (\d+)/);
    const filesWithErrorsMatch = processOutput.match(/Files with errors: (\d+)/);
    const successRateMatch = processOutput.match(/Success rate: ([\d.]+)%/);
    
    return {
      totalFiles: filesAnalyzedMatch ? parseInt(filesAnalyzedMatch[1]) : 0,
      analyzedFiles: filesAnalyzedMatch ? parseInt(filesAnalyzedMatch[1]) : 0,
      filesWithErrors: filesWithErrorsMatch ? parseInt(filesWithErrorsMatch[1]) : 0,
      successRate: successRateMatch ? parseFloat(successRateMatch[1]) : 0
    };
  }
  
  private static buildProblemSnippets(codeSnippets: string, csvContent: string): ProblemSnippet[] {
    const snippets: ProblemSnippet[] = [];
    
    const lines = csvContent.split('\n');
    lines.slice(1).forEach((line) => {
      const csvRow = this.parseCSVRow(line);
      if (csvRow.length >= 6) {
        const smellType = csvRow[0]?.trim();
        const smellName = csvRow[1]?.trim();
        const description = csvRow[2]?.trim();
        const filePath = csvRow[3]?.trim();
        const lineNumber = csvRow[4]?.trim();
        const severity = csvRow[5]?.trim();
        
        if (smellName && filePath && lineNumber) {
          const snippetMatch = codeSnippets.match(
            new RegExp(`File: ${filePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*?🔍 Code around line ${lineNumber}:.*?(?=\\n\\n|File:|$)`, 's')
          );
          
          snippets.push({
            filePath,
            lineNumber: parseInt(lineNumber),
            codeLines: description,
            smellName,
            issue: description,
            contextLines: snippetMatch ? snippetMatch[0] : 'Code snippet not available',
            severity: severity || 'unknown'
          });
        }
      }
    });
    
    return snippets.slice(0, 15); // Limit to top 15 most critical issues
  }
  
  private static parseCSVRow(row: string): string[] {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < row.length; i++) {
      const char = row[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  }
  
  private static identifyHighRiskFiles(csvContent: string): FileRiskSummary[] {
    const fileRisks = new Map<string, FileRiskSummary>();
    
    
    return Array.from(fileRisks.values())
      .sort((a, b) => b.severityScore - a.severityScore)
      .slice(0, 10); // Top 10 riskiest files
  }
  
  private static categorizeSmells(csvContent: string) {
    return {
      structuralSmells: [],
      codeSmells: [],
      architecturalSmells: []
    };
  }
  
  private static extractProjectFiles(csvContent: string): string[] {
    const files = new Set<string>();
    return Array.from(files);
  }
  
  private static extractDependencies(projectPath: string): string[] {
    return [];
  }
  
  private static calculateSmellCounts(csvContent: string) {
    return {
      structural: 0,
      code: 0,
      architectural: 0,
      total: 0
    };
  }
}
