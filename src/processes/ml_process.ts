import * as child_process from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

const OUTPUT_FOLDER = 'output';

export function runMlScript(filePath: string) {
    // Get the extension's installation path
    const extension = vscode.extensions.getExtension('dodoseni.codeanalyzer-test');
    if (!extension) {
        throw new Error('Extension not found. Cannot locate ML analyzer.');
    }
    
    // Resolve the ML analyzer directory from the extension path
    const extensionPath = extension.extensionPath;
    let cwd = path.join(extensionPath, 'ml_smells_detector');
    
    // Fallback: check if it exists, if not try workspace-relative path for development
    if (!fs.existsSync(cwd)) {
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        const developmentPath = workspaceRoot ? path.join(workspaceRoot, 'ml_smells_detector') : null;
        if (developmentPath && fs.existsSync(developmentPath)) {
            cwd = developmentPath;
        } else {
            throw new Error(`ML analyzer not found at ${cwd} or ${developmentPath}`);
        }
    }
    
    const cliPath = path.join(cwd, 'ml_code_smell_detector', 'cli.py');
    if (!fs.existsSync(cliPath)) {
        throw new Error(`ML analyzer CLI not found at ${cliPath}`);
    }
    
    // Determine the correct Python executable for cross-platform compatibility
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    
    const command = [pythonExecutable, cliPath, 'analyze', filePath];

    console.log(`Platform: ${process.platform}`);
    console.log(`Python executable: ${pythonExecutable}`);
    console.log(`Extension path: ${extensionPath}`);
    console.log(`Resolved ML analyzer cwd: ${cwd}`);
    console.log(`CLI path: ${cliPath}`);
    console.log(`Running command: ${command.join(' ')} in directory: ${cwd}`);

        return new Promise<{ txtFilePath: string, csvFilePath: string }>((resolve, reject) => {
            // Ensure the output folder exists
            //const outputFolderPath = path.resolve(OUTPUT_FOLDER);
            const outputFolderPath = path.join(cwd, OUTPUT_FOLDER);
            if (!fs.existsSync(outputFolderPath)) {
                fs.mkdirSync(outputFolderPath, { recursive: true });
                console.log(`Created output folder: ${outputFolderPath}`);
            } else {
                console.log(`Output folder already exists: ${outputFolderPath}`);
            }
            
            // Additional diagnostics for Linux debugging  
            console.log(`Current working directory exists: ${fs.existsSync(cwd)}`);
            console.log(`CLI file exists: ${fs.existsSync(cliPath)}`);
            console.log(`Directory contents of ${cwd}:`, fs.existsSync(cwd) ? fs.readdirSync(cwd) : 'Directory not found');
            
            const process = child_process.spawn(command[0], command.slice(1),{ cwd });

            let output = '';
            let error = '';

            process.stdout.on('data', (data) => { 
                output += data.toString();
                // Only log stdout in development (when workspace contains the analyzer)
                if (cwd.includes(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '')) {
                    console.log(`ML analyzer stdout: ${data.toString()}`);
                }
            });

        process.stderr.on('data', (data) => {
            const stderrText = data.toString();
            error += stderrText;
            
            // Completely suppress stderr output to keep console clean
            // All errors are still captured in the 'error' variable for debugging if needed
        });            process.on('close', (code) => {
                if (code === 0) {
                    // Check for the existence of the expected output files
                    const txtFilePath = path.join(outputFolderPath, 'analysis_report.txt');
                    const csvFilePath = path.join(outputFolderPath, 'analysis_report.csv');

                    console.log(`Expected output files: ${txtFilePath}, ${csvFilePath}`);

                    // Check if files were created successfully
                    if (fs.existsSync(txtFilePath) && fs.existsSync(csvFilePath)) {
                        console.log('Files created successfully.');
                        const csvContent = fs.readFileSync(csvFilePath, 'utf8');
                        const txtContent=fs.readFileSync(txtFilePath, 'utf8');
                        resolve({ txtFilePath, csvFilePath });
                    } else {
                        console.error('Failed to create output files.');
                        reject('Failed to create output files.');
                    }
                } else {
                    console.error(`Process exited with code ${code}`);
                    reject(`Error: ${error}`);
                }
            });
        });
        

    }

