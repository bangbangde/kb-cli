#!/usr/bin/env node

import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { newCommand } from "./commands/new.js";
import { indexCommand } from "./commands/index.js";
import { interactiveMode } from "./commands/interactive.js";
import { syncCommand } from "./commands/sync.js";

const program = new Command();

program
  .name("kb")
  .description(
    "A lightweight CLI tool for managing Markdown-based personal knowledge base",
  )
  .version("1.1.0");

program
  .command("init [path]")
  .description("Initialize knowledge base (default: .kb/repo)")
  .option("-c, --clone <url>", "Clone from Git repository URL")
  .option("-e, --editor <editor>", "Set default editor (e.g., code, vim, subl)")
  .action(
    async (path?: string, options?: { clone?: string; editor?: string }) => {
      await initCommand(path, options);
    },
  );

program
  .command("new [title]")
  .description("Create a new note")
  .action(async (title?: string) => {
    await newCommand(title);
  });

program
  .command("index")
  .description("Generate index file (README.md)")
  .action(async () => {
    await indexCommand();
  });

program
  .command("sync")
  .description("Sync local repository with remote (git pull & push)")
  .action(async () => {
    await syncCommand();
  });

// 如果没有提供任何参数，进入交互模式
if (process.argv.length === 2) {
  interactiveMode();
} else {
  program.parse();
}
