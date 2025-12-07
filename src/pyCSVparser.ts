/**
 * Parses Python analysis CSV output and extracts code snippets from source files
 */
import * as fs from 'fs';
import * as path from 'path';

function parseCSVRow(row: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < row.length; i++) {
        const char = row[i];
        const nextChar = row[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i++; // Skip next quote
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    
    result.push(current); // Add the last field
    return result;
}

function extractCodeSnippets(fileSnippets: Map<string, Set<number>>, projectBasePath?: string): string {
    let snippetsText = "\n\n--- Code Snippets from Files with Smells ---\n";
    
    for (const [filePath, lineNumbers] of fileSnippets) {
        try {
            let resolvedPath = filePath;
            let fileExists = false;
            
            if (fs.existsSync(filePath)) {
                resolvedPath = filePath;
                fileExists = true;
            }
            else if (projectBasePath) {
                const relativePath = path.resolve(projectBasePath, filePath);
                if (fs.existsSync(relativePath)) {
                    resolvedPath = relativePath;
                    fileExists = true;
                }
            }
            if (!fileExists && projectBasePath) {
                const commonPaths = [
                    path.resolve(projectBasePath, filePath),
                    path.resolve(projectBasePath, 'src', filePath),
                    path.resolve(projectBasePath, filePath.replace(/^\//, '')), // Remove leading slash
                    path.resolve(path.dirname(projectBasePath), filePath)
                ];
                
                for (const testPath of commonPaths) {
                    if (fs.existsSync(testPath)) {
                        resolvedPath = testPath;
                        fileExists = true;
                        break;
                    }
                }
            }
            
            if (fileExists) {
                const fileContent = fs.readFileSync(resolvedPath, 'utf8');
                const lines = fileContent.split('\n');
                
                snippetsText += `\nFile: ${filePath}\n`;
                snippetsText += `Resolved Path: ${resolvedPath}\n`;
                snippetsText += "=" + "=".repeat(Math.max(filePath.length, resolvedPath.length) + 5) + "\n";
                
                const sortedLines = Array.from(lineNumbers).sort((a, b) => a - b);
                
                for (const lineNum of sortedLines) {
                    const startLine = Math.max(1, lineNum - 5); // 5 lines before for more context
                    const endLine = Math.min(lines.length, lineNum + 5); // 5 lines after
                    
                    snippetsText += `\n🔍 Code around line ${lineNum}:\n`;
                    snippetsText += "-".repeat(30) + "\n";
                    
                    for (let i = startLine; i <= endLine; i++) {
                        const lineIndex = i - 1; // Convert to 0-based index
                        if (lineIndex >= 0 && lineIndex < lines.length) {
                            const marker = i === lineNum ? "🚨 " : "   ";
                            const lineContent = lines[lineIndex].trim() === '' ? '<empty line>' : lines[lineIndex];
                            snippetsText += `${marker}${i.toString().padStart(4)}: ${lineContent}\n`;
                        }
                    }
                    snippetsText += "\n";
                }
            } else {
                snippetsText += `\n❌ File: ${filePath}\n`;
                snippetsText += `   Tried paths:\n`;
                snippetsText += `   - ${filePath}\n`;
                if (projectBasePath) {
                    snippetsText += `   - ${path.resolve(projectBasePath, filePath)}\n`;
                    snippetsText += `   - ${path.resolve(projectBasePath, 'src', filePath)}\n`;
                }
                snippetsText += `   (File not found or not accessible)\n`;
            }
        } catch (error) {
            snippetsText += `\n❌ File: ${filePath}\n`;
            snippetsText += `   Error reading file: ${error}\n`;
        }
    }
    
    return snippetsText;
}

export function formatPyCsvContent(csvContent: string, processOutput?: string, projectBasePath?: string): { formattedText: string, filteredText: string, smellNames: string[], codeSnippets: string } {
    if (csvContent.includes('No structural smells detected') && 
        csvContent.includes('No code smells detected') && 
        csvContent.includes('No architectural smells detected')) {
        
        const outputMessage = processOutput ? 
            `Python Code Quality Analysis Result
==========================================

Process Output:
${processOutput}

✅ Great news! No code smells detected in the analyzed directory.

Summary:
--------${processOutput ? (() => {
    const lines = [];
    const filesAnalyzedMatch = processOutput.match(/Files analyzed: (\d+)/);
    const filesWithErrorsMatch = processOutput.match(/Files with errors: (\d+)/);
    const successRateMatch = processOutput.match(/Success rate: ([\d.]+)%/);
    
    if (filesAnalyzedMatch) lines.push(`Files analyzed: ${filesAnalyzedMatch[1]}`);
    if (filesWithErrorsMatch) lines.push(`Files with errors: ${filesWithErrorsMatch[1]}`);
    if (successRateMatch) lines.push(`Success rate: ${successRateMatch[1]}%`);
    
    if (lines.length > 0) {
        return '\n' + lines.join('\n') + '\n--------------------------';
    }
    return '';
})() : ''}
• No structural smells
• No code smells  
• No architectural smells

This indicates that the code follows good practices and maintains high quality standards.` :
            `Python Code Quality Analysis Result
==========================================

✅ Great news! No code smells detected in the analyzed directory.

The analysis completed successfully and found:
• No structural smells
• No code smells  
• No architectural smells

This indicates that the code follows good practices and maintains high quality standards.

Note: If you expected to find issues, try analyzing a larger project or check the analysis configuration thresholds.`;
        
        return {
            formattedText: outputMessage,
            filteredText: `Python Code Quality Analysis: No code smells detected. The code appears to follow good practices with no structural, code, or architectural issues found.`,
            smellNames: [],
            codeSnippets: ""
        };
    }

    const rows: string[] = [];

    interface SmellData {
        type: string;
        name: string;
        description: string;
        filePath: string;
        lineNumber: string;
        severity: string;
        numericSeverity: number;
        formatted: string;
    }

    let structuralSmells: SmellData[] = [];
    let codeSmells: SmellData[] = [];
    let architecturalSmells: SmellData[] = [];

    let structuralFiltered: string[] = [];
    let codeFiltered: string[] = [];
    let architecturalFiltered: string[] = [];

    let structuralSmellCounts: Record<string, number> = {};
    let codeSmellCounts: Record<string, number> = {};
    let architecturalSmellCounts: Record<string, number> = {};

    const smellSet: Set<string> = new Set(); // To track unique smells
    
    const fileSnippets: Map<string, Set<number>> = new Map();

    const lines = csvContent.split('\n');

    const headers = lines[0].split(',');

    lines.slice(1).forEach((line) => {
        const row = line.split(','); 

        if (row.length < headers.length) return;

        const csvRow = parseCSVRow(line);
        if (csvRow.length < 6) return;

        const smellType = csvRow[0]?.trim(); // e.g., 'Structural', 'Code', 'Architectural'
        const smellName = csvRow[1]?.trim(); // e.g., 'High Cyclomatic Complexity'
        const description = csvRow[2]?.trim(); // e.g., 'Method "process_data" has complexity of 15'
        const filePath = csvRow[3]?.trim(); // e.g., 'src/processor.py'
        const lineNumber = csvRow[4]?.trim(); // e.g., '45'
        const severity = csvRow[5]?.trim(); // e.g., 'high' or numeric severity

        if (!smellType || !smellName || !description) return;

        let numericSeverity = 0;
        if (severity && !isNaN(parseFloat(severity))) {
            numericSeverity = parseFloat(severity);
        } else if (severity) {
            switch (severity.toLowerCase()) {
                case 'critical': numericSeverity = 100; break;
                case 'high': numericSeverity = 75; break;
                case 'medium': numericSeverity = 50; break;
                case 'low': numericSeverity = 25; break;
                default: numericSeverity = 0;
            }
        }

        if (filePath && lineNumber && !isNaN(parseInt(lineNumber))) {
            if (!fileSnippets.has(filePath)) {
                fileSnippets.set(filePath, new Set());
            }
            fileSnippets.get(filePath)!.add(parseInt(lineNumber));
        }

        const formattedRow = {
            type: smellType,
            name: smellName,
            description: description,
            filePath: filePath || 'Unknown',
            lineNumber: lineNumber || 'Unknown',
            severity: severity || 'Unknown',
            numericSeverity: numericSeverity,
            formatted: `- ${smellName}: ${description}
  File: ${filePath || 'Unknown'}
  Line: ${lineNumber || 'Unknown'}
  Severity: ${severity || 'Unknown'}
  ----------------------
`
        };

        const filteredLines: string[] = [];
        filteredLines.push(`Smell: ${smellName} (File: ${filePath}, Line: ${lineNumber}, Severity: ${severity})`);
        
        if (description && description.trim() !== '') {
            filteredLines.push(`Description: ${description}`);
        }
        
        const filteredRow = filteredLines.join('\n') + '\n---\n';

        smellSet.add(smellName);

        if (smellType === 'Structural') {
            structuralSmells.push(formattedRow);
            structuralFiltered.push(filteredRow);
            structuralSmellCounts[smellName] = (structuralSmellCounts[smellName] || 0) + 1;
        } else if (smellType === 'Code') {
            codeSmells.push(formattedRow);
            codeFiltered.push(filteredRow);
            codeSmellCounts[smellName] = (codeSmellCounts[smellName] || 0) + 1;
        } else if (smellType === 'Architectural') {
            architecturalSmells.push(formattedRow);
            architecturalFiltered.push(filteredRow);
            architecturalSmellCounts[smellName] = (architecturalSmellCounts[smellName] || 0) + 1;
        }
    });

    rows.push('Code Quality Analysis Report');
    rows.push('============================');

    const sortBySeverity = (a: SmellData, b: SmellData) => b.numericSeverity - a.numericSeverity;
    
    structuralSmells.sort(sortBySeverity);
    codeSmells.sort(sortBySeverity);
    architecturalSmells.sort(sortBySeverity);

    rows.push('\nStructural Smells:');
    rows.push('-------------------');
    if (structuralSmells.length > 0) {
        rows.push(structuralSmells.map(smell => smell.formatted).join(''));
    } else {
        rows.push('None detected');
    }

    rows.push('\nCode Smells:');
    rows.push('------------');
    if (codeSmells.length > 0) {
        rows.push(codeSmells.map(smell => smell.formatted).join(''));
    } else {
        rows.push('None detected');
    }

    rows.push('\nArchitectural Smells:');
    rows.push('---------------------');
    if (architecturalSmells.length > 0) {
        rows.push(architecturalSmells.map(smell => smell.formatted).join(''));
    } else {
        rows.push('None detected');
    }

    rows.push('\nSummary:');
    rows.push('--------');
    
    if (processOutput) {
        const filesAnalyzedMatch = processOutput.match(/Files analyzed: (\d+)/);
        const filesWithErrorsMatch = processOutput.match(/Files with errors: (\d+)/);
        const successRateMatch = processOutput.match(/Success rate: ([\d.]+)%/);
        
        if (filesAnalyzedMatch) {
            rows.push(`Files analyzed: ${filesAnalyzedMatch[1]}`);
        }
        if (filesWithErrorsMatch) {
            rows.push(`Files with errors: ${filesWithErrorsMatch[1]}`);
        }
        if (successRateMatch) {
            rows.push(`Success rate: ${successRateMatch[1]}%`);
        }
        
        if (filesAnalyzedMatch || filesWithErrorsMatch || successRateMatch) {
            rows.push('--------------------------');
        }
    }
    
    rows.push(`Total Structural Smells: ${structuralSmells.length}`);
    rows.push(`Total Code Smells: ${codeSmells.length}`);
    rows.push(`Total Architectural Smells: ${architecturalSmells.length}`);

    let codeSnippets = "";
    if (fileSnippets.size > 0) {
        codeSnippets = extractCodeSnippets(fileSnippets, projectBasePath);
    }

    const filteredRows: string[] = [];
    
    filteredRows.push('Python Code Quality Analysis Summary:');
    filteredRows.push(`Total Structural Smells: ${structuralSmells.length}`);
    filteredRows.push(`Total Code Smells: ${codeSmells.length}`);
    filteredRows.push(`Total Architectural Smells: ${architecturalSmells.length}`);
    filteredRows.push('\nDetailed Smells:');

    if (structuralFiltered.length > 0) {
        filteredRows.push('\nStructural Smells:');
        filteredRows.push(structuralFiltered.join('\n'));
    }
    
    if (codeFiltered.length > 0) {
        filteredRows.push('\nCode Smells:');
        filteredRows.push(codeFiltered.join('\n'));
    }
    
    if (architecturalFiltered.length > 0) {
        filteredRows.push('\nArchitectural Smells:');
        filteredRows.push(architecturalFiltered.join('\n'));
    }

    return {
        formattedText: rows.join('\n'),
        filteredText: filteredRows.join('\n'),
        smellNames: Array.from(smellSet),
        codeSnippets: codeSnippets
    };
}
