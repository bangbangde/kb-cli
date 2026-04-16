import { join, basename } from 'path';
import { promises as fs } from 'fs';
import { getRepoPath, getNotesPath } from '../utils/config.js';
import { readFile, readDir } from '../utils/fs.js';
import { parseFrontmatter, extractTitle } from '../utils/frontmatter.js';

interface NoteInfo {
  filename: string;
  title: string;
  created: string;
  path: string;
}

export async function indexCommand(): Promise<void> {
  try {
    const repoPath = await getRepoPath();
    const notesPath = await getNotesPath();
    
    const files = await readDir(notesPath);
    const mdFiles = files.filter(f => f.endsWith('.md'));
    
    if (mdFiles.length === 0) {
      console.log('No notes found.');
      return;
    }
    
    const notes: NoteInfo[] = [];
    
    for (const file of mdFiles) {
      const filepath = join(notesPath, file);
      try {
        const content = await readFile(filepath);
        const parsed = parseFrontmatter(content);
        
        if (parsed && parsed.data) {
          notes.push({
            filename: file,
            title: extractTitle(content, file),
            created: parsed.data.created || '',
            path: `notes/${file}`
          });
        } else {
          console.warn(`Warning: Failed to parse ${file}`);
        }
      } catch (error) {
        console.warn(`Warning: Failed to read ${file}: ${(error as Error).message}`);
      }
    }
    
    notes.sort((a, b) => b.created.localeCompare(a.created));
    
    const readmeContent = generateReadme(notes);
    const readmePath = join(repoPath, 'README.md');
    
    await fs.writeFile(readmePath, readmeContent, 'utf-8');
    
    console.log(`✓ Index generated, containing ${notes.length} notes`);
    console.log(`  Index path: ${readmePath}`);
  } catch (error) {
    console.error('Failed to generate index:', (error as Error).message);
    process.exit(1);
  }
}

function generateReadme(notes: NoteInfo[]): string {
  const lines: string[] = [
    '# Knowledge Base',
    '',
    '## Recent Updates',
    ''
  ];
  
  for (const note of notes) {
    const dateStr = note.created ? ` - ${note.created}` : '';
    lines.push(`- [${note.title}](${note.path})${dateStr}`);
  }
  
  lines.push('');
  
  return lines.join('\n');
}
