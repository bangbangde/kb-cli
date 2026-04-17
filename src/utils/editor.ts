import { execa } from "execa";
import { select } from "@inquirer/prompts";
import { loadConfig, saveConfig } from "./config.js";

interface EditorPreset {
  name: string;
  command: string;
}

const EDITOR_PRESETS: EditorPreset[] = [
  {
    name: "Visual Studio Code",
    command: "code",
  },
  {
    name: "Trae",
    command: "trae",
  },
  {
    name: "Cursor",
    command: "cursor",
  },
];

async function isAvailable(editor: string): Promise<boolean> {
  try {
    await execa(editor, ["--version"], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

export const getAvailableEditors = async (): Promise<EditorPreset[]> => {
  const results = await Promise.all(
    EDITOR_PRESETS.map(async (editor) => ({
      editor,
      available: await isAvailable(editor.command),
    })),
  );
  return results
    .filter((result) => result.available)
    .map((result) => result.editor);
};

export const open = async (...args: string[]): Promise<void> => {
  const config = await loadConfig();
  const repoPath = config.repoPath;
  let editor = config.editor;
  if (!editor) {
    editor = await selectDefaultEditor();
  }
  if (editor) {
    console.log(`Opening with: ${editor} ${[repoPath, ...args]}`);
    await execa(editor, [repoPath, ...args], { stdio: "inherit" });
  } else {
    console.warn("No editor available. Please open the file manually.");
  }
};

export const selectDefaultEditor = async (): Promise<string> => {
  const availableEditors = await getAvailableEditors();

  if (availableEditors.length === 0) {
    return "";
  }

  try {
    const selectedEditor = await select({
      message: "Please select your default editor:",
      choices: availableEditors.map((e) => ({
        name: `${e.name} (${e.command})`,
        value: e.command,
      })),
    });
    const currentConfig = await loadConfig();
    await saveConfig({
      ...currentConfig,
      editor: selectedEditor,
    });
    return selectedEditor;
  } catch (error: any) {
    if (error.name !== "PromptCancelledError") {
      console.warn(
        "Warning: Failed to set default editor:",
        (error as Error).message,
      );
    }
    return "";
  }
};
