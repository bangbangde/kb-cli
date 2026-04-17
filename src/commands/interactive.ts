import { select, input, confirm } from "@inquirer/prompts";
import { loadConfig, getDefaultRepoPath } from "../utils/config.js";
import { expandPath } from "../utils/fs.js";
import { newCommand } from "./new.js";
import { indexCommand } from "./index.js";
import { initCommand } from "./init.js";
import * as editor from "../utils/editor.js";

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
      console.log(
        "Non-interactive environment detected, switching to command line mode",
      );
      console.log("Use the following commands:");
      console.log("  kb init [path]              - Initialize knowledge base");
      console.log(
        "  kb init --clone <url>       - Clone remote knowledge base",
      );
      console.log("  kb new [title]              - Create new note");
      console.log("  kb index                    - Rebuild index");
      console.log("");
      console.log("Or use kb --help to see all commands");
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
    console.error("Interactive mode error:", (error as Error).message);
    console.error(
      "Please try using command line mode or set terminal to interactive mode",
    );
    process.exit(1);
  }
}

async function handleNoConfig(): Promise<void> {
  console.log("Welcome to kb-cli knowledge base management tool!");
  console.log("Knowledge base not initialized yet.\n");

  let action: string;

  try {
    action = await select({
      message: "Please select an action:",
      choices: [
        { name: "Initialize new knowledge base", value: "init" },
        { name: "Clone remote knowledge base", value: "clone" },
        { name: "Exit", value: "exit" },
      ],
    });
  } catch (error: any) {
    if (error.name === "PromptCancelledError") {
      console.log("Operation cancelled");
      process.exit(0);
    } else {
      console.error("Error:", error.message);
      process.exit(1);
    }
  }

  if (action === "exit") {
    console.log("Goodbye!");
    return;
  }

  if (action === "init") {
    await initNewKnowledgeBase();
  } else if (action === "clone") {
    await cloneRemoteKnowledgeBase();
  }
}

async function setupKnowledgeBase(localPath: string, remoteUrl?: string) {
  const selectedEditor = await editor.selectDefaultEditor();

  await initCommand(localPath, {
    clone: remoteUrl,
    editor: selectedEditor || undefined,
  });

  if (selectedEditor) {
    let openInIDE: boolean;

    try {
      openInIDE = await confirm({
        message: "Would you like to open the knowledge base in your IDE?",
        default: true,
      });
    } catch {
      openInIDE = false;
    }

    if (openInIDE) {
      try {
        await editor.open(selectedEditor, expandPath(localPath));
      } catch (error) {
        console.warn(
          "Warning: Failed to open editor:",
          (error as Error).message,
        );
      }
    }
  }
}

async function initNewKnowledgeBase(): Promise<void> {
  const defaultPath = getDefaultRepoPath();

  let repoPath: string;

  try {
    repoPath = await input({
      message: "Please enter the local path for the knowledge base:",
      default: defaultPath,
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return "Please enter a valid path";
        }
        return true;
      },
    });
  } catch (error: any) {
    if (error.name === "PromptCancelledError") {
      console.log("Operation cancelled");
      process.exit(0);
    } else {
      console.error("Error:", error.message);
      process.exit(1);
    }
  }

  setupKnowledgeBase(repoPath);
}

async function cloneRemoteKnowledgeBase(): Promise<void> {
  let remoteUrl: string;
  let localPath: string;

  try {
    remoteUrl = await input({
      message: "Please enter the remote repository URL:",
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return "Please enter a valid repository URL";
        }
        // Simple validation for Git URL
        if (
          !input.includes("git") &&
          !input.includes("http") &&
          !input.includes("ssh://")
        ) {
          return "Please enter a valid Git repository URL";
        }
        return true;
      },
    });

    const defaultPath = getDefaultRepoPath();

    localPath = await input({
      message: "Please enter the local path:",
      default: defaultPath,
      validate: (input: string) => {
        if (!input || input.trim().length === 0) {
          return "Please enter a valid path";
        }
        return true;
      },
    });
  } catch (error: any) {
    if (error.name === "PromptCancelledError") {
      console.log("Operation cancelled");
      process.exit(0);
    } else {
      console.error("Error:", error.message);
      process.exit(1);
    }
  }
  setupKnowledgeBase(localPath, remoteUrl);
}

async function handleHasConfig(): Promise<void> {
  const config = await loadConfig();
  console.log(`Current knowledge base path: ${config.repoPath}\n`);

  let action: string;

  try {
    action = await select({
      message: "Please select an action:",
      choices: [
        { name: "Create new note", value: "new" },
        { name: "Rebuild index", value: "index" },
        { name: "Exit", value: "exit" },
      ],
    });
  } catch (error: any) {
    if (error.name === "PromptCancelledError") {
      console.log("Operation cancelled");
      process.exit(0);
    } else {
      console.error("Error:", error.message);
      process.exit(1);
    }
  }

  if (action === "exit") {
    console.log("Goodbye!");
  } else if (action === "new") {
    await createNewNote();
  } else if (action === "index") {
    await rebuildIndex();
  }
}

async function createNewNote(): Promise<void> {
  let title: string;

  try {
    title = await input({
      message: "Please enter the note title:",
      default: "",
    });
  } catch (error: any) {
    if (error.name === "PromptCancelledError") {
      console.log("Operation cancelled");
      process.exit(0);
    } else {
      console.error("Error:", error.message);
      process.exit(1);
    }
  }

  await newCommand(title);
}

async function rebuildIndex(): Promise<void> {
  console.log("\nRebuilding index...\n");
  await indexCommand();
  console.log("");
}
