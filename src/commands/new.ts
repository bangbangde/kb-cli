import { join } from 'path';
import { spawn } from 'child_process';
import { loadConfig, getNotesPath } from '../utils/config.js';
import { ensureDir, fileExists } from '../utils/fs.js';
import { generateId } from '../utils/id.js';
import { createMarkdown } from '../utils/frontmatter.js';

export async function newCommand(title?: string): Promise<void> {
  try {
    const config = await loadConfig();
    
    if (!config.repoPath) {
      console.error('Error: Knowledge base not initialized. Please run `kb init` first or run `kb` to enter interactive mode.');
      process.exit(1);
    }
    
    const notesPath = await getNotesPath();
    await ensureDir(notesPath);
    
    const id = generateId();
    const filename = `${id}.md`;
    const filepath = join(notesPath, filename);
    
    if (await fileExists(filepath)) {
      console.error(`Error: File ${filename} already exists`);
      process.exit(1);
    }
    
    const content = createMarkdown(id, title || 'Untitled Note');
    
    const { writeFile } = await import('fs/promises');
    await writeFile(filepath, content, 'utf-8');
    
    console.log(`✓ Note created: ${filename}`);
    console.log(`  Path: ${filepath}`);
    
    await openInEditor(filepath);
  } catch (error) {
    console.error('Failed to create note:', (error as Error).message);
    process.exit(1);
  }
}

async function openInEditor(filepath: string): Promise<void> {
  const config = await loadConfig();
  const editor = config.editor || process.env.EDITOR || process.env.VISUAL;
  
  if (!editor) {
    console.log('\nNote: No editor set in config or environment variables (EDITOR or VISUAL)');
    console.log('You can open the note manually:');
    console.log(`  ${filepath}`);
    return;
  }
  
  console.log(`\nOpening with ${editor}...`);
  
  const child = spawn(editor, [filepath], {
    stdio: 'inherit',
    detached: true
  });
  
  child.on('error', (error) => {
    console.error(`Failed to open editor: ${error.message}`);
    console.log(`Please open manually: ${filepath}`);
  });
}
