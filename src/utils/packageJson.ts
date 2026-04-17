import { writeFile } from "./fs.js";

interface Package {
  name: string;
  version: string;
  description?: string;
  scripts?: {
    [key: string]: string;
  };
  [key: string]: unknown;
}

export function createPackageJsonContent(name: string = "kb-notes"): Package {
  return {
    name,
    version: "1.0.0",
    description: "Knowledge base notes",
    scripts: {
      new: "kb new",
      index: "kb index",
      sync: "kb sync",
    },
  };
}

export async function createPackageJson(
  dirPath: string,
  name?: string,
): Promise<void> {
  const packageJson = createPackageJsonContent(name);
  const content = JSON.stringify(packageJson, null, 2);
  await writeFile(`${dirPath}/package.json`, content);
}
