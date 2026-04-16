import { select, input, confirm } from '@inquirer/prompts';
import { loadConfig, saveConfig, getDefaultRepoPath } from '../utils/config.js';
import { expandPath, ensureDir } from '../utils/fs.js';
import { execa } from 'execa';
import { newCommand } from './new.js';
import { indexCommand } from './index.js';

// 检查是否为 TTY 环境
function isInteractive(): boolean {
  return process.stdin.isTTY && process.stdout.isTTY;
}

// 确保 stdin 正确配置
function setupStdin(): void {
  if (process.stdin.isTTY === undefined) {
    // 确保 stdin 在需要时可以被读取
    process.stdin.setRawMode = process.stdin.setRawMode || (() => {});
  }
}

export async function interactiveMode(): Promise<void> {
  try {
    // 确保 stdin 正确配置
    setupStdin();
    
    // 检测是否为交互式环境
    if (!isInteractive()) {
    console.log('Non-interactive environment detected, switching to command line mode');
    console.log('Use the following commands:');
    console.log('  kb init [path]              - Initialize knowledge base');
    console.log('  kb init --clone <url>       - Clone remote knowledge base');
    console.log('  kb new [title]              - Create new note');
    console.log('  kb index                    - Rebuild index');
    console.log('');
    console.log('Or use kb --help to see all commands');
    return;
  }

    const config = await loadConfig();
    const hasConfig = config.repoPath && config.repoPath.length > 0;

    if (!hasConfig) {
      await handleNoConfig();
    } else {
      await handleHasConfig();
    }
  } catch (error) {
    console.error('交互模式错误:', (error as Error).message);
    console.error('请尝试使用命令行模式或设置终端为交互模式');
    process.exit(1);
  }
}

async function handleNoConfig(): Promise<void> {
  console.log('Welcome to kb-cli knowledge base management tool!');
  console.log('Knowledge base not initialized yet.\n');

  let action: string;
  
  try {
    action = await select({
      message: 'Please select an action:',
      choices: [
        { name: 'Initialize new knowledge base', value: 'init' },
        { name: 'Clone remote knowledge base', value: 'clone' },
        { name: 'Exit', value: 'exit' }
      ]
    });
  } catch (error: any) {
    if (error.name === 'PromptCancelledError') {
      console.log('Operation cancelled');
      process.exit(0);
    } else {
      console.error('Error:', error.message);
      process.exit(1);
    }
  }

  if (action === 'exit') {
    console.log('Goodbye!');
    return;
  }

  if (action === 'init') {
    await initNewKnowledgeBase();
  } else if (action === 'clone') {
    await cloneRemoteKnowledgeBase();
  }
}

async function initNewKnowledgeBase(): Promise<void> {
  const defaultPath = getDefaultRepoPath();
  
  let repoPath: string;
  
  try {
    repoPath = await input({
      message: 'Please enter the local path for the knowledge base:',
      default: defaultPath,
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return 'Please enter a valid path';
        }
        return true;
      }
    });
  } catch (error: any) {
    if (error.name === 'PromptCancelledError') {
      console.log('Operation cancelled');
      process.exit(0);
    } else {
      console.error('Error:', error.message);
      process.exit(1);
    }
  }

  const expandedPath = expandPath(repoPath);
  
  // Create directories
  await ensureDir(expandedPath);
  await ensureDir(`${expandedPath}/notes`);
  
  // Initialize git repository
  try {
    await execa('git', ['init'], {
      cwd: expandedPath,
      stdio: 'inherit'
    });
    console.log('✓ Git repository initialized successfully');
  } catch (error) {
    console.warn('Warning: Failed to initialize git repository:', (error as Error).message);
  }
  
  // Save config
  const config = await loadConfig();
  config.repoPath = expandedPath;
  await saveConfig(config);

  console.log('\n✓ Knowledge base initialized successfully!');
  console.log(`  Knowledge base path: ${expandedPath}`);
  console.log(`  Notes directory: ${expandedPath}/notes\n`);
  
  // Ask user to select default editor
  let editor: string;
  
  try {
    editor = await select({
      message: 'Please select your default editor:',
      choices: [
        { name: 'Visual Studio Code (code)', value: 'code' },
        { name: 'Sublime Text (subl)', value: 'subl' },
        { name: 'Vim (vim)', value: 'vim' },
        { name: 'Emacs (emacs)', value: 'emacs' },
        { name: 'Atom (atom)', value: 'atom' },
        { name: 'IntelliJ IDEA (idea)', value: 'idea' },
        { name: 'WebStorm (webstorm)', value: 'webstorm' },
        { name: 'Use system default (EDITOR env var)', value: '' }
      ]
    });
    
    // Save editor config
    const updatedConfig = await loadConfig();
    updatedConfig.editor = editor;
    await saveConfig(updatedConfig);
    
    if (editor) {
      console.log(`✓ Default editor set to: ${editor}`);
    } else {
      console.log('✓ Will use system default editor (EDITOR environment variable)');
    }
  } catch (error: any) {
    if (error.name !== 'PromptCancelledError') {
      console.warn('Warning: Failed to set default editor:', (error as Error).message);
    }
  }

  // Ask if user wants to create first note
  let createNote: boolean;
  
  try {
    createNote = await confirm({
      message: 'Would you like to create your first note?',
      default: true
    });
  } catch {
    // If error, skip creating note
    createNote = false;
  }

  if (createNote) {
    await createNewNote();
  }
}

async function cloneRemoteKnowledgeBase(): Promise<void> {
  let remoteUrl: string;
  let localPath: string;
  
  try {
    remoteUrl = await input({
      message: 'Please enter the remote repository URL:',
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return 'Please enter a valid repository URL';
        }
        // Simple validation for Git URL
        if (!input.includes('git') && !input.includes('http') && !input.includes('ssh://')) {
          return 'Please enter a valid Git repository URL';
        }
        return true;
      }
    });

    const defaultPath = getDefaultRepoPath();
    
    localPath = await input({
      message: 'Please enter the local path:',
      default: defaultPath,
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return 'Please enter a valid path';
        }
        return true;
      }
    });
  } catch (error: any) {
    if (error.name === 'PromptCancelledError') {
      console.log('Operation cancelled');
      process.exit(0);
    } else {
      console.error('Error:', error.message);
      process.exit(1);
    }
  }

  const expandedPath = expandPath(localPath);
  
  console.log(`\nCloning repository: ${remoteUrl}`);
  
  try {
    await execa('git', ['clone', remoteUrl, expandedPath], {
      stdio: 'inherit'
    });
    
    // Ensure notes directory exists
    await ensureDir(`${expandedPath}/notes`);
    
    // Save config
    const config = await loadConfig();
    config.repoPath = expandedPath;
    await saveConfig(config);

    console.log('\n✓ Remote knowledge base cloned successfully!');
    console.log(`  Knowledge base path: ${expandedPath}\n`);
    
    // Ask user to select default editor
    let editor: string;
    
    try {
      editor = await select({
        message: 'Please select your default editor:',
        choices: [
          { name: 'Visual Studio Code (code)', value: 'code' },
          { name: 'Sublime Text (subl)', value: 'subl' },
          { name: 'Vim (vim)', value: 'vim' },
          { name: 'Emacs (emacs)', value: 'emacs' },
          { name: 'Atom (atom)', value: 'atom' },
          { name: 'IntelliJ IDEA (idea)', value: 'idea' },
          { name: 'WebStorm (webstorm)', value: 'webstorm' },
          { name: 'Use system default (EDITOR env var)', value: '' }
        ]
      });
      
      // Save editor config
      const updatedConfig = await loadConfig();
      updatedConfig.editor = editor;
      await saveConfig(updatedConfig);
      
      if (editor) {
        console.log(`✓ Default editor set to: ${editor}`);
      } else {
        console.log('✓ Will use system default editor (EDITOR environment variable)');
      }
    } catch (error: any) {
      if (error.name !== 'PromptCancelledError') {
        console.warn('Warning: Failed to set default editor:', (error as Error).message);
      }
    }
  } catch (error) {
    console.error('\n✗ Cloning failed:', (error as Error).message);
    process.exit(1);
  }
}

async function handleHasConfig(): Promise<void> {
  const config = await loadConfig();
  console.log(`Current knowledge base path: ${config.repoPath}\n`);

  while (true) {
    let action: string;
    
    try {
      action = await select({
        message: 'Please select an action:',
        choices: [
          { name: '📝 Create new note', value: 'new' },
          { name: '🔄 Rebuild index', value: 'index' },
          { name: '🚪 Exit', value: 'exit' }
        ]
      });
    } catch (error: any) {
      if (error.name === 'PromptCancelledError') {
        console.log('Operation cancelled');
        process.exit(0);
      } else {
        console.error('Error:', error.message);
        process.exit(1);
      }
    }

    if (action === 'exit') {
      console.log('Goodbye!');
      break;
    }

    if (action === 'new') {
      await createNewNote();
    } else if (action === 'index') {
      await rebuildIndex();
    }
  }
}

async function createNewNote(): Promise<void> {
  let title: string;
  
  try {
    title = await input({
      message: 'Please enter the note title:',
      default: '',
    });
  } catch (error: any) {
    if (error.name === 'PromptCancelledError') {
      console.log('Operation cancelled');
      process.exit(0);
    } else {
      console.error('Error:', error.message);
      process.exit(1);
    }
  }

  await newCommand(title);
}

async function rebuildIndex(): Promise<void> {
  console.log('\nRebuilding index...\n');
  await indexCommand();
  console.log('');
}
