import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

import { mdFile } from "@minitype/minitype";
import { parse } from "yaml";

import { mapping } from "./theme/markdown.js";
import { type Book, type Chapter, renderBook } from "./theme/render.js";

/** books/<slug>/config.yaml のうち組版に使う項目。 */
type BookConfig = {
  title: string;
  summary?: string;
  chapters: string[];
};

/** チャプターの Markdown 冒頭に置かれるフロントマター。 */
type ChapterFrontmatter = {
  title?: string;
};

const AUTHOR = "UtakataKyosui";

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(packageDir, "out");

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    all: { type: "boolean" },
    book: { type: "string", short: "b", multiple: true },
    source: { type: "string", short: "s" },
  },
});

const sourceRootValue = values.source ?? process.env.MYZENNS_ROOT;
if (!sourceRootValue) {
  console.error(
    "usage: pnpm build --source <MyZenns path> --book <slug> [--all]",
  );
  console.error("MYZENNS_ROOT can be used instead of --source.");
  process.exit(1);
}

const sourceRoot = resolve(sourceRootValue);
const booksDir = join(sourceRoot, "books");
if (!existsSync(booksDir)) {
  throw new Error(`books/ が原稿リポジトリにありません: ${sourceRoot}`);
}

/** books/ 直下で config.yaml を持つディレクトリを slug として集める。 */
const listSlugs = (): string[] =>
  readdirSync(booksDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(join(booksDir, entry.name, "config.yaml")),
    )
    .map((entry) => entry.name)
    .sort();

/**
 * config.yaml のパース結果が組版に必要な形をしているか確かめて返す。
 * yaml.parse() は any を返すため、ここで弾かないと後段が読みにくい例外で落ちる。
 */
const parseBookConfig = (value: unknown, slug: string): BookConfig => {
  if (typeof value !== "object" || value === null) {
    throw new Error(`${slug}/config.yaml の中身がオブジェクトではありません`);
  }
  const config = value as Partial<BookConfig>;
  if (typeof config.title !== "string") {
    throw new Error(`${slug}/config.yaml に title がありません`);
  }
  if (
    !Array.isArray(config.chapters) ||
    config.chapters.some((name) => typeof name !== "string")
  ) {
    throw new Error(
      `${slug}/config.yaml の chapters が文字列の配列ではありません`,
    );
  }
  return config as BookConfig;
};

/** 1冊を読み込んで PDF として書き出す。 */
const buildBook = async (slug: string): Promise<void> => {
  const bookDir = join(booksDir, slug);
  const configPath = join(bookDir, "config.yaml");
  if (!existsSync(configPath)) {
    throw new Error(`${slug} が books/ に見つかりません`);
  }

  const config = parseBookConfig(
    parse(await readFile(configPath, "utf-8")),
    slug,
  );

  const chapters: Chapter[] = [];
  for (const name of config.chapters) {
    const chapterPath = join(bookDir, `${name}.md`);
    if (!existsSync(chapterPath)) {
      throw new Error(`${slug}/config.yaml が指す ${name}.md がありません`);
    }
    const { blocks, frontmatter } = await mdFile<ChapterFrontmatter>(
      chapterPath,
      mapping,
    );
    chapters.push({ title: frontmatter.title ?? name, blocks });
  }

  const coverPath = join(bookDir, "cover.png");
  const book: Book = {
    coverPath: existsSync(coverPath) ? coverPath : undefined,
    title: config.title,
    summary: config.summary ?? "",
    author: AUTHOR,
    chapters,
  };

  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, `${slug}.pdf`);
  await renderBook(book, outPath);
  console.log(`書き出しました: ${outPath}`);
};

// slug は CLI 引数と環境変数 BOOK の両方から受ける。
// vite プレビューは引数を渡せないため、BOOK 経由で対象を指定する。
// --book を複数回渡すと、フォントの読み込みを 1 回で済ませたまま複数冊を組版できる。
const requested =
  values.book ??
  (positionals[0] ?? process.env.BOOK)?.split(/\s+/).filter(Boolean);

if (!values.all && !requested?.length) {
  console.error(
    "usage: pnpm build --source <MyZenns path> --book <slug> [--all]",
  );
  console.error(`slug: ${listSlugs().join(", ")}`);
  process.exit(1);
}

const targets = values.all ? listSlugs() : (requested ?? []);
for (const slug of targets) {
  await buildBook(slug);
}
