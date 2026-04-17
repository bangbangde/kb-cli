import {
  loadConfig,
  saveConfig,
  getConfigDir,
  getDefaultRepoPath,
} from "../utils/config.js";
import { expandPath, ensureDir, fileExists } from "../utils/fs.js";
import { join } from "path";
import { execa } from "execa";
import { createPackageJson } from "../utils/packageJson.js";

export interface InitOptions {
  clone?: string;
  editor?: string;
}

export async function initCommand(
  repoPath?: string,
  options: InitOptions = {},
): Promise<void> {
  try {
    const configDir = getConfigDir();
    const defaultRepoPath = getDefaultRepoPath();

    const config = await loadConfig();

    if (config.repoPath) {
      console.log(`Knowledge base already initialized at: ${config.repoPath}`);
      console.log(
        "To reinitialize, please manually edit or delete the config file:",
      );
      console.log(`  ${join(configDir, "config.json")}`);
      return;
    }

    console.log("Initializing knowledge base...");
    console.log(`Config directory: ${configDir}`);
    console.log("");

    const finalRepoPath = repoPath ? expandPath(repoPath) : defaultRepoPath;

    // Check if path already exists
    if (await fileExists(finalRepoPath)) {
      console.log(`Warning: Path ${finalRepoPath} already exists`);
    }

    if (options.clone) {
      console.log(`Cloning repository from ${options.clone}...`);
      try {
        await execa("git", ["clone", options.clone, finalRepoPath], {
          stdio: "inherit",
        });
        console.log("✓ Repository cloned successfully");
      } catch (error) {
        console.error("Failed to clone repository:", (error as Error).message);
        process.exit(1);
      }
    } else {
      // Create directory structure
      await ensureDir(finalRepoPath);
      await ensureDir(join(finalRepoPath, "notes"));

      // Create package.json file
      await createPackageJson(finalRepoPath);
      console.log("✓ package.json created successfully");

      // Initialize git repository
      try {
        await execa("git", ["init"], {
          cwd: finalRepoPath,
          stdio: "inherit",
        });
        console.log("✓ Git repository initialized successfully");
      } catch (error) {
        console.warn(
          "Warning: Failed to initialize git repository:",
          (error as Error).message,
        );
      }
    }

    config.repoPath = finalRepoPath;

    // Set editor if provided
    if (options.editor) {
      config.editor = options.editor;
      console.log(`✓ Default editor set to: ${options.editor}`);
    }

    await saveConfig(config);

    console.log("✓ Knowledge base initialized successfully");
    console.log(`  Knowledge base path: ${finalRepoPath}`);
    console.log(`  Config file: ${join(configDir, "config.json")}`);
    console.log(`  Notes directory: ${join(finalRepoPath, "notes")}`);

    if (!options.editor) {
      console.log(
        "\nNote: No default editor set. You can set it later by running `kb` and selecting the editor option.",
      );
    }
  } catch (error) {
    console.error(
      "Failed to initialize knowledge base:",
      (error as Error).message,
    );
    process.exit(1);
  }
}
