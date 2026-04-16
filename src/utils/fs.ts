import { promises as fs } from 'fs';
import { homedir } from 'os';
import { platform } from 'os';
import { join as pathJoin } from 'path';

export async function ensureDir(dir: string): Promise<void> {
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
      throw error;
    }
  }
}

export function expandPath(path: string): string {
  if (path.startsWith('~/')) {
    return join(homedir(), path.slice(2));
  }
  return path;
}

export function join(...paths: string[]): string {
  return pathJoin(...paths);
}

export async function fileExists(path: string): Promise<boolean> {
  try {
    await fs.access(path);
    return true;
  } catch {
    return false;
  }
}

export async function readFile(path: string): Promise<string> {
  return await fs.readFile(path, 'utf-8');
}

export async function writeFile(path: string, content: string): Promise<void> {
  await fs.writeFile(path, content, 'utf-8');
}

export async function readDir(path: string): Promise<string[]> {
  return await fs.readdir(path);
}

export function isWindows(): boolean {
  return platform() === 'win32';
}

export function getUserConfigDir(): string {
  if (isWindows()) {
    return process.env.USERPROFILE || homedir();
  }
  return homedir();
}
