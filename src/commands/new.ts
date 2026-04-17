import { join } from "path";
import { spawn } from "child_process";
import { loadConfig, getNotesPath } from "../utils/config.js";
import { ensureDir, fileExists } from "../utils/fs.js";
import { generateId } from "../utils/id.js";
import { createMarkdown } from "../utils/frontmatter.js";
import { open } from "../utils/editor.js";

export async function newCommand(title?: string): Promise<void> {
  try {
    const config = await loadConfig();

    if (!config.repoPath) {
      console.error(
        "Error: Knowledge base not initialized. Please run `kb init` first or run `kb` to enter interactive mode.",
      );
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

    const content = createMarkdown(id, title || "Untitled Note");

    const { writeFile } = await import("fs/promises");
    await writeFile(filepath, content, "utf-8");

    console.log(`✓ Note created: ${filename}`);
    console.log(`  Path: ${filepath}`);
    await open(filepath);
  } catch (error) {
    console.error("Failed to create note:", (error as Error).message);
    process.exit(1);
  }
}
