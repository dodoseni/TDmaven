/**
 * Extension entry point - activates the VS Code extension and registers sidebar provider
 */
import * as vscode from 'vscode';
import { SidebarProvider } from './SidebarProvider';

export function activate(context: vscode.ExtensionContext) {
    console.log('Code Analyzer extension is now active!');

    const sidebarProvider = new SidebarProvider(context.extensionUri, context);
    
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            "webapi-sidebar",
            sidebarProvider
        )
    );

    console.log('Code Analyzer extension activated successfully');
}

export function deactivate() {
    console.log('Code Analyzer extension deactivated');
}