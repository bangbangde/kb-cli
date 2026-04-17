import matter from "gray-matter";
import { formatDate } from "./id.js";

export interface FrontmatterData {
  id: string;
  title: string;
  tags: string[];
  created: string;
  updated: string;
}

export function parseFrontmatter(
  content: string,
): { data: FrontmatterData; content: string } | null {
  try {
    const parsed = matter(content);
    return {
      data: parsed.data as FrontmatterData,
      content: parsed.content,
    };
  } catch (error) {
    return null;
  }
}

export function createMarkdown(id: string, title: string = ""): string {
  const today = formatDate(new Date());
  const frontmatter: FrontmatterData = {
    id,
    title,
    tags: [],
    created: today,
    updated: today,
  };

  const content = matter.stringify(`\n# ${title || "Untitled"}\n`, frontmatter);
  return content;
}

export function updateFrontmatter(
  content: string,
  updates: Partial<FrontmatterData>,
): string {
  const parsed = matter(content);
  const data = { ...parsed.data, ...updates } as FrontmatterData;
  return matter.stringify(parsed.content, data);
}

export function extractTitle(content: string, filename: string): string {
  const parsed = parseFrontmatter(content);
  if (parsed?.data.title) {
    return parsed.data.title;
  }

  const match = content.match(/^#\s+(.+)$/m);
  if (match) {
    return match[1].trim();
  }

  return filename.replace(/\.md$/, "");
}
