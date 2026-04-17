import { execa } from "execa";
import { getRepoPath } from "../utils/config.js";

export async function syncCommand(): Promise<void> {
  try {
    const repoPath = await getRepoPath();

    console.log("Starting sync process...");
    console.log(`Repository path: ${repoPath}\n`);

    const isGitRepo = await checkGitRepo(repoPath);
    if (!isGitRepo) {
      console.error("Error: Not a git repository");
      process.exit(1);
    }

    const hasRemote = await checkRemote(repoPath);
    if (!hasRemote) {
      console.error("Error: No remote repository configured");
      console.log(
        "Please add a remote repository using: git remote add origin <url>",
      );
      process.exit(1);
    }

    const hasChanges = await checkLocalChanges(repoPath);
    if (hasChanges) {
      console.log("Warning: You have uncommitted changes");
      console.log("Please commit or stash your changes before syncing.\n");

      console.log("--- Git Status Output ---");
      await execa("git", ["status"], {
        cwd: repoPath,
        stdio: "inherit",
      });
      console.log("-------------------------\n");
      process.exit(1);
    }

    console.log("Fetching from remote...");
    try {
      const result = await execa("git", ["fetch"], {
        cwd: repoPath,
        reject: false,
      });

      if (result.failed) {
        console.error("\n--- Git Fetch Output ---");
        console.log(result.stdout);
        console.error(result.stderr);
        console.log("------------------------\n");
        console.error("Error: Fetch failed");
        console.log(
          "Please check your network connection and remote repository access.\n",
        );
        process.exit(1);
      }

      console.log("✓ Fetch completed\n");
    } catch (error) {
      console.error("\n--- Git Fetch Error ---");
      console.error((error as Error).message);
      console.log("-----------------------\n");
      throw error;
    }

    const { ahead, behind } = await getCommitDiff(repoPath);

    console.log(`Local is ${ahead} commits ahead of remote`);
    console.log(`Local is ${behind} commits behind remote\n`);

    if (behind > 0) {
      console.log("Pulling changes from remote...");
      try {
        const result = await execa("git", ["pull", "--rebase"], {
          cwd: repoPath,
          reject: false,
        });

        if (result.failed || result.stderr.includes("CONFLICT")) {
          console.error("\n--- Git Pull Output ---");
          console.log(result.stdout);
          console.error(result.stderr);
          console.log("----------------------\n");
          console.error("Error: Pull failed due to conflicts or other issues");
          console.log(
            "Please resolve the conflicts manually and then run `kb sync` again.\n",
          );
          process.exit(1);
        }

        console.log(result.stdout);
        console.log("✓ Pull completed successfully\n");
      } catch (error) {
        console.error("\n--- Git Pull Error ---");
        console.error((error as Error).message);
        console.log("----------------------\n");
        throw error;
      }
    }

    if (ahead > 0) {
      console.log("Pushing changes to remote...");
      try {
        const result = await execa("git", ["push"], {
          cwd: repoPath,
          reject: false,
        });

        if (result.failed) {
          console.error("\n--- Git Push Output ---");
          console.log(result.stdout);
          console.error(result.stderr);
          console.log("-----------------------\n");
          console.error("Error: Push failed");
          console.log("Please resolve the issue manually.\n");
          process.exit(1);
        }

        console.log(result.stdout);
        console.log("✓ Push completed successfully\n");
      } catch (error) {
        console.error("\n--- Git Push Error ---");
        console.error((error as Error).message);
        console.log("----------------------\n");
        throw error;
      }
    }

    if (ahead === 0 && behind === 0) {
      console.log("✓ Local repository is already up to date with remote\n");
    }

    console.log("✓ Sync completed successfully");
  } catch (error) {
    console.error("\nSync failed:", (error as Error).message);
    process.exit(1);
  }
}

async function checkGitRepo(repoPath: string): Promise<boolean> {
  try {
    await execa("git", ["rev-parse", "--git-dir"], { cwd: repoPath });
    return true;
  } catch {
    return false;
  }
}

async function checkRemote(repoPath: string): Promise<boolean> {
  try {
    const result = await execa("git", ["remote"], { cwd: repoPath });
    return result.stdout.trim().length > 0;
  } catch {
    return false;
  }
}

async function checkLocalChanges(repoPath: string): Promise<boolean> {
  try {
    const result = await execa("git", ["status", "--porcelain"], {
      cwd: repoPath,
    });
    return result.stdout.trim().length > 0;
  } catch {
    return false;
  }
}

async function getCommitDiff(
  repoPath: string,
): Promise<{ ahead: number; behind: number }> {
  try {
    const branchResult = await execa(
      "git",
      ["rev-parse", "--abbrev-ref", "HEAD"],
      { cwd: repoPath },
    );
    const currentBranch = branchResult.stdout.trim();

    const result = await execa(
      "git",
      [
        "rev-list",
        "--left-right",
        "--count",
        `${currentBranch}...origin/${currentBranch}`,
      ],
      {
        cwd: repoPath,
        reject: false,
      },
    );

    const [ahead, behind] = result.stdout.trim().split(/\s+/).map(Number);
    return { ahead: ahead || 0, behind: behind || 0 };
  } catch {
    return { ahead: 0, behind: 0 };
  }
}
