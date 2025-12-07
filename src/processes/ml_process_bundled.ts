/**
 * Executes ML code smell analysis using bundled Python analyzer
 */
import * as child_process from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

const OUTPUT_FOLDER = 'output';

export function runMlScript(filePath: string) {
    const extension = vscode.extensions.getExtension('dodoseni.codeanalyzer-test');
    if (!extension) {
        throw new Error('Extension not found. Cannot locate ML analyzer.');
    }
    
    const extensionPath = extension.extensionPath;
    let cwd = path.join(extensionPath, 'ml_smells_detector');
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

    console.log(`Platform: ${process.platform}`);
    console.log(`Extension path: ${extensionPath}`);
    console.log(`Resolved ML analyzer cwd: ${cwd}`);
    console.log(`CLI path: ${cliPath}`);

    return checkMLDependencies()
        .then(() => runMLAnalysis(cliPath, filePath, cwd))
        .catch(error => {
            console.error('ML Analysis failed:', error);
            throw error;
        });

}

async function checkMLDependencies(): Promise<void> {
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    
    return new Promise((resolve, reject) => {
        const testCmd = `${pythonExecutable} -c "import astroid; print('Dependencies OK')"`;
        
        child_process.exec(testCmd, (error, stdout, stderr) => {
            if (error) {
                showDependencyInstructions();
                reject(new Error('ML analysis requires Python packages. Please see the installation guide.'));
            } else {
                console.log('ML dependencies are available');
                resolve();
            }
        });
    });
}

function showDependencyInstructions(): void {
    const installCommand = process.platform === 'win32' ? 
        'pip install astroid numpy pandas scikit-learn' : 
        'pip3 install astroid numpy pandas scikit-learn';

    vscode.window.showErrorMessage(
        'ML Code Analysis requires Python packages to be installed.',
        'Show Instructions', 
        'Copy Install Command'
    ).then(selection => {
        if (selection === 'Show Instructions') {
            vscode.workspace.openTextDocument({
                content: `# ML Code Analyzer - Installation Instructions

## Required Python Packages
The ML Code Analysis feature requires these Python packages:

### Core Dependencies (Required):
${installCommand}

### Optional (for advanced analysis):
pip install tensorflow torch transformers

## Installation Steps:
1. Open your terminal/command prompt
2. Run the install command above
3. Restart VS Code
4. Try the ML analysis again

## Troubleshooting:
- If you get permission errors, try adding --user flag
- For conda environments: conda install astroid numpy pandas scikit-learn
- For virtual environments: activate your env first, then install

## Alternative:
You can still use the Python Quality Analysis feature which has fewer dependencies.
`,
                language: 'markdown'
            }).then(doc => {
                vscode.window.showTextDocument(doc);
            });
        } else if (selection === 'Copy Install Command') {
            vscode.env.clipboard.writeText(installCommand);
            vscode.window.showInformationMessage('Install command copied to clipboard!');
        }
    });
}

function runMLAnalysis(cliPath: string, filePath: string, cwd: string): Promise<{ txtFilePath: string, csvFilePath: string }> {
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    const command = [pythonExecutable, cliPath, 'analyze', filePath];

    console.log(`Running ML analysis: ${command.join(' ')} in directory: ${cwd}`);

    return new Promise<{ txtFilePath: string, csvFilePath: string }>((resolve, reject) => {
        const outputFolderPath = path.join(cwd, OUTPUT_FOLDER);
        if (!fs.existsSync(outputFolderPath)) {
            fs.mkdirSync(outputFolderPath, { recursive: true });
            console.log(`Created output folder: ${outputFolderPath}`);
        } else {
            console.log(`Output folder already exists: ${outputFolderPath}`);
        }
        
        console.log(`Current working directory exists: ${fs.existsSync(cwd)}`);
        console.log(`CLI file exists: ${fs.existsSync(cliPath)}`);
        console.log(`Directory contents of ${cwd}:`, fs.existsSync(cwd) ? fs.readdirSync(cwd) : 'Directory not found');
        const env = {
            ...process.env,
            PYTHONPATH: cwd + (process.env.PYTHONPATH ? (process.platform === 'win32' ? ';' : ':') + process.env.PYTHONPATH : '')
        };

        const childProcess = child_process.spawn(command[0], command.slice(1), { 
            cwd: cwd,
            env: env
        });

        let output = '';
        let error = '';

        childProcess.stdout.on('data', (data) => { 
            output += data.toString();
            if (cwd.includes(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '')) {
                console.log(`ML analyzer stdout: ${data.toString()}`);
            }
        });

        childProcess.stderr.on('data', (data) => {
            const stderrText = data.toString();
            error += stderrText;
            
            console.log(`ML analyzer stderr: ${stderrText}`);
        });

        childProcess.on('close', (code) => {
            if (code === 0) {
                const txtFilePath = path.join(outputFolderPath, 'analysis_report.txt');
                const csvFilePath = path.join(outputFolderPath, 'analysis_report.csv');

                console.log(`Expected output files: ${txtFilePath}, ${csvFilePath}`);
                if (fs.existsSync(txtFilePath) && fs.existsSync(csvFilePath)) {
                    console.log('Files created successfully.');
                    resolve({ txtFilePath, csvFilePath });
                } else {
                    console.error('Failed to create output files.');
                    reject(new Error('Failed to create output files.'));
                }
            } else {
                console.error(`Process exited with code ${code}`);
                if (error.includes('ModuleNotFoundError')) {
                    const missingModule = error.match(/No module named '(\w+)'/)?.[1];
                    showDependencyInstructions();
                    reject(new Error(`Missing Python module: ${missingModule}. Please install the required dependencies.`));
                    return;
                }
                
                console.error(`Error output: ${error}`);
                reject(new Error(`Error: ${error}`));
            }
        });

        childProcess.on('error', (err) => {
            console.error(`Failed to start ML analyzer process: ${err.message}`);
            reject(new Error(`Failed to start process: ${err.message}`));
        });
    });
}
