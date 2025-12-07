/**
 * Executes Python code quality analysis using bundled Python analyzer
 */
import * as child_process from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

const OUTPUT_FOLDER = 'output';

export function runCodeQualityScript(filePath: string) {
    const extension = vscode.extensions.getExtension('dodoseni.codeanalyzer-test');
    if (!extension) {
        throw new Error('Extension not found. Cannot locate Python analyzer.');
    }
    
    const extensionPath = extension.extensionPath;
    let cwd = path.join(extensionPath, 'python_smells_detector');
    if (!fs.existsSync(cwd)) {
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        const developmentPath = workspaceRoot ? path.join(workspaceRoot, 'python_smells_detector') : null;
        if (developmentPath && fs.existsSync(developmentPath)) {
            cwd = developmentPath;
        } else {
            throw new Error(`Python analyzer not found at ${cwd} or ${developmentPath}`);
        }
    }
    
    const configFilePath = path.join(cwd, 'code_quality_config.yaml');
    
    const outputFolderPath = path.join(cwd, OUTPUT_FOLDER);
    const outputBaseName = path.join(outputFolderPath, 'analysis_report');
    
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    
    const srcDir = path.join(cwd, 'src');
    const mainScript = path.join(srcDir, 'code_quality_analyzer', 'main.py');
    if (!fs.existsSync(mainScript)) {
        throw new Error(`Python analyzer main script not found at ${mainScript}`);
    }
    const workingDir = srcDir;
    const command = [pythonExecutable, '-m', 'code_quality_analyzer.main', filePath, '--config', configFilePath, '--output', outputBaseName];
    
    console.log(`Platform: ${process.platform}`);
    console.log(`Python executable: ${pythonExecutable}`);
    console.log(`Extension path: ${extensionPath}`);
    console.log(`Resolved Python analyzer cwd: ${cwd}`);
    console.log(`Config file path: ${configFilePath}`);
    console.log(`Output base name: ${outputBaseName}`);
    console.log(`Working directory: ${workingDir}`);
    console.log(`Running command: ${command.join(' ')} in directory: ${workingDir}`);

    return checkPythonDependencies()
        .then(() => runPythonAnalysis(command, workingDir, cwd, configFilePath, outputBaseName))
        .catch((error: any) => {
            console.error('Python Analysis failed:', error);
            throw error;
        });
}

async function checkPythonDependencies(): Promise<void> {
    const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
    
    return new Promise((resolve, reject) => {
        const testCmd = `${pythonExecutable} -c "import astroid; import networkx; import yaml; print('Dependencies OK')"`;
        
        child_process.exec(testCmd, (error, stdout, stderr) => {
            if (error) {
                showPythonDependencyInstructions();
                reject(new Error('Python Quality Analysis requires additional Python packages. Please see the installation guide.'));
            } else {
                console.log('Python Quality Analysis dependencies are available');
                resolve();
            }
        });
    });
}

function showPythonDependencyInstructions(): void {
    const installCommand = process.platform === 'win32' ? 
        'pip install astroid networkx pyyaml pytest' : 
        'pip3 install astroid networkx pyyaml pytest';

    vscode.window.showErrorMessage(
        'Python Quality Analysis requires additional Python packages to be installed.',
        'Show Instructions', 
        'Copy Install Command'
    ).then(selection => {
        if (selection === 'Show Instructions') {
            vscode.workspace.openTextDocument({
                content: `# Python Quality Analyzer - Installation Instructions

## Required Python Packages
The Python Quality Analysis feature requires these Python packages:

### Core Dependencies (Required):
${installCommand}

### What each package does:
- astroid: Python AST analysis
- networkx: Graph analysis for structural smells
- pyyaml: Configuration file parsing
- pytest: Testing framework detection

## Installation Steps:
1. Open your terminal/command prompt
2. Run the install command above
3. Restart VS Code
4. Try the Python Quality Analysis again

## Troubleshooting:
- If you get permission errors, try adding --user flag:
  ${installCommand} --user
- For conda environments: 
  conda install astroid networkx pyyaml pytest
- For virtual environments: 
  1. Activate your environment first
  2. Then run the install command

## Alternative Installation Methods:

### Using conda:
conda install -c conda-forge astroid networkx pyyaml pytest

### Using poetry:
poetry add astroid networkx pyyaml pytest

## Alternative:
You can still use the ML Code Analysis feature if you have those dependencies installed.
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

function runPythonAnalysis(command: string[], workingDir: string, cwd: string, configFilePath: string, outputBaseName: string): Promise<{ txtFilePath: string, csvFilePath: string, processOutput: string }> {
    console.log(`Running Python Quality Analysis: ${command.join(' ')} in directory: ${workingDir}`);

    return new Promise<{ txtFilePath: string, csvFilePath: string, processOutput: string }>((resolve, reject) => {
        const outputFolderPath = path.join(cwd, OUTPUT_FOLDER);
        if (!fs.existsSync(outputFolderPath)) {
            fs.mkdirSync(outputFolderPath, { recursive: true });
            console.log(`Created output folder: ${outputFolderPath}`);
        } else {
            console.log(`Output folder already exists: ${outputFolderPath}`);
        }

        console.log(`Base directory exists: ${fs.existsSync(cwd)}`);
        console.log(`Working directory exists: ${fs.existsSync(workingDir)}`);
        console.log(`Config file exists: ${fs.existsSync(configFilePath)}`);
        
        if (workingDir.endsWith('src')) {
            const mainModulePath = path.join(workingDir, 'code_quality_analyzer', 'main.py');
            console.log(`Main module exists at: ${mainModulePath} - ${fs.existsSync(mainModulePath)}`);
        }
        const pythonPaths = [cwd];
        const srcDir = path.join(cwd, 'src');
        if (fs.existsSync(srcDir)) {
            pythonPaths.push(srcDir);
        }
        
        const env = {
            ...process.env,
            PYTHONPATH: pythonPaths.join(process.platform === 'win32' ? ';' : ':') + 
                       (process.env.PYTHONPATH ? (process.platform === 'win32' ? ';' : ':') + process.env.PYTHONPATH : '')
        };

        const childProcess = child_process.spawn(command[0], command.slice(1), { 
            cwd: workingDir,
            env: env
        });

        let output = '';
        let error = '';

        childProcess.stdout.on('data', (data) => {
            output += data.toString();
            if (cwd.includes(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '')) {
                console.log(`Python analyzer stdout: ${data.toString()}`);
            }
        });

        childProcess.stderr.on('data', (data) => {
            const stderrText = data.toString();
            error += stderrText;
        });

        childProcess.on('close', (code) => {
            if (code === 0) {
                let txtFilePath = path.join(outputFolderPath, 'analysis_report.txt');
                let csvFilePath = path.join(outputFolderPath, 'analysis_report.csv');
                
                const altTxtFilePath = path.join(outputFolderPath, 'code_quality_report.txt');
                const altCsvFilePath = path.join(outputFolderPath, 'code_quality_report.csv');
                if (!fs.existsSync(txtFilePath) && fs.existsSync(altTxtFilePath)) {
                    txtFilePath = altTxtFilePath;
                }
                if (!fs.existsSync(csvFilePath) && fs.existsSync(altCsvFilePath)) {
                    csvFilePath = altCsvFilePath;
                }

                console.log(`Expected output files: ${txtFilePath}, ${csvFilePath}`);

                if (fs.existsSync(txtFilePath) && fs.existsSync(csvFilePath)) {
                    console.log('Files created successfully.');
                    const csvContent = fs.readFileSync(csvFilePath, 'utf8');
                    const txtContent = fs.readFileSync(txtFilePath, 'utf8');
                    resolve({ txtFilePath, csvFilePath, processOutput: output });
                } else {
                    console.error('Failed to create output files.');
                    console.error(`Checked paths: ${txtFilePath}, ${csvFilePath}`);
                    console.error(`Alt paths: ${altTxtFilePath}, ${altCsvFilePath}`);
                    reject('Failed to create output files.');
                }
            } else {
                console.error(`Process exited with code ${code}`);
                console.error(`Error output: ${error}`);
                if (error.includes('ModuleNotFoundError')) {
                    const missingModule = error.match(/No module named '(\w+)'/)?.[1];
                    showPythonDependencyInstructions();
                    reject(new Error(`Missing Python module: ${missingModule}. Please install the required dependencies.`));
                    return;
                }
                
                reject(new Error(`Error: ${error}`));
            }
        });

        childProcess.on('error', (err) => {
            console.error(`Failed to start Python analyzer process: ${err.message}`);
            reject(`Failed to start process: ${err.message}`);
        });
    });
}
