import { promises as fs } from "fs";
import { join } from "path";
import { homedir } from "os";
import { expandPath, ensureDir, isWindows } from "./fs.js";

export interface KbConfig {
  repoPath: string;
  editor?: string;
}

const CONFIG_DIR = isWindows()
  ? join(process.env.USERPROFILE || homedir(), ".kb")
  : join(homedir(), ".kb");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");
const DEFAULT_REPO_PATH = join(CONFIG_DIR, "repo");
const NOTES_DIR = "notes";

const DEFAULT_CONFIG: KbConfig = {
  repoPath: "",
  editor: "",
};

export async function loadConfig(): Promise<KbConfig> {
  try {
    const content = await fs.readFile(CONFIG_FILE, "utf-8");
    const config = JSON.parse(content);
    return { ...DEFAULT_CONFIG, ...config };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return DEFAULT_CONFIG;
    }
    throw error;
  }
}

export async function saveConfig(config: KbConfig): Promise<void> {
  await ensureDir(CONFIG_DIR);
  await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2), "utf-8");
}

export function getConfigPath(): string {
  return CONFIG_FILE;
}

export function getConfigDir(): string {
  return CONFIG_DIR;
}

export function getDefaultRepoPath(): string {
  return DEFAULT_REPO_PATH;
}

export function getNotesDir(): string {
  return NOTES_DIR;
}

export async function getNotesPath(): Promise<string> {
  const config = await loadConfig();
  if (!config.repoPath) {
    throw new Error("Knowledge base not initialized. Run `kb init` first.");
  }
  return join(expandPath(config.repoPath), NOTES_DIR);
}

export async function getRepoPath(): Promise<string> {
  const config = await loadConfig();
  if (!config.repoPath) {
    throw new Error("Knowledge base not initialized. Run `kb init` first.");
  }
  return expandPath(config.repoPath);
}
