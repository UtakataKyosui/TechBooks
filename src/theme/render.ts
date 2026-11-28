import {
  type Block,
  type BlockExtender,
  type Body,
  backgroundImage,
  bottom,
  box,
  calculatePhysicalPadding,
  captionTransformer,
  cmyk,
  em,
  fill,
  footnoteTransformer,
  formatValidationErrors,
  type Gap,
  H,
  minitype,
  newpage,
  p,
  page,
  Q,
  solid,
  toc,
  validateDocument,
  vspace,
} from "@minitype/minitype";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { blockStyles, commandStyles, keyColor } from "./markdown.js";

/** 1つの章。Zenn のチャプター1ファイルに対応する。 */
export type Chapter = {
  title: string;
  blocks: (Block | BlockExtender)[];
};

/** 組版する本の全体。 */
export type Book = {
  title: string;
  summary: string;
  author: string;
  /** 表紙画像のパス。ない本は扉から始める。 */
  coverPath?: string;
  chapters: Chapter[];
};

const size = "B5";
const fontSize = Q(13);
const lineHeight = H(22);
const fontDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../fonts",
);

const gaps: Gap[] = [
  ["h1", "fallback", 10],
  ["h2", "fallback", 4],
  ["h3", "fallback", 3],
  ["h4", "fallback", 2],
  ["fallback", "h1", 16],
  ["fallback", "h2", 10],
  ["fallback", "h3", 7],
  ["fallback", "h4", 5],

  ["paragraph", "paragraph", 0],

  ["li1", "li1", 1],
  ["li1", "li2", 1],
  ["li2", "li1", 1],
  ["li2", "li2", 1],
  ["paragraph", "li1", 4],
  ["li1", "paragraph", 4],
  ["li2", "paragraph", 4],

  ["fallback", "box", 5],
  ["box", "fallback", 5],
  ["fallback", "code", 4],
  ["code", "fallback", 4],

  ["fallback", "table", 5],
  ["table", "fallback", 5],
  ["image", "caption", 3],
  ["caption", "paragraph", 6],

  ["footnote", "footnote", 2],
  ["fallback", "footnote", 4],
];

/** 柱。左右ページで寄せを変え、書名を刷る。coverPages は扉の前にある表紙のページ数。 */
const header = (title: string, coverPages: number) => ({
  type: "flow" as const,
  position: "pillar" as const,
  blockOffset: -14,
  blocks: [
    box(
      [
        p(title, {
          align: (pageIndex: number) =>
            (pageIndex - coverPages) % 2 === 1 ? "right" : "left",
          font: "SourceHanSansJP-Regular",
          firstIndent: 0,
          size: Q(11),
          effects: [fill(cmyk(0, 0, 0, 70))],
        }),
      ],
      {
        padding: bottom(2.5),
        border: bottom(solid(0.2, keyColor)),
      },
    ),
  ],
  page: (pageIndex: number) => pageIndex - coverPages >= 2,
});

/** ノンブル。表紙と扉と目次には振らない。 */
const footer = (coverPages: number) => ({
  type: "flow" as const,
  position: "nombre" as const,
  blockOffset: 8,
  blocks: [
    p([[page]], {
      align: "center" as const,
      firstIndent: 0,
      font: "SourceHanSansJP-Regular",
      size: Q(11),
    }),
  ],
  page: (pageIndex: number) => pageIndex - coverPages >= 2,
});

/** 表紙。画像を1ページ全面に敷く。 */
const coverPage = (coverPath: string): (Block | BlockExtender)[] => [
  backgroundImage(coverPath, { direction: "both", margin: 0, page: 0 }),
  vspace(1),
  newpage(),
];

/** 扉。書名と概要と著者を組む。 */
const titlePage = (book: Book): Block[] => [
  vspace(55),
  p(book.title, {
    font: "SourceHanSansJP-Bold",
    size: Q(34),
    lineHeight: em(1.35),
    firstIndent: 0,
    align: "center",
    effects: [fill(keyColor)],
  }),
  vspace(10),
  p(book.summary, {
    font: "SourceHanSerifJP-Regular",
    size: Q(12),
    lineHeight: em(1.8),
    firstIndent: 0,
    align: "left",
  }),
  vspace(16),
  p(book.author, {
    font: "SourceHanSansJP-Regular",
    size: Q(14),
    firstIndent: 0,
    align: "center",
  }),
  newpage(),
];

/** 目次。章見出しと節見出しだけを載せる。 */
const tocPage = (): (Block | BlockExtender)[] => [
  p("目次", {
    font: "SourceHanSansJP-Bold",
    size: Q(22),
    firstIndent: 0,
    effects: [fill(keyColor)],
  }),
  vspace(8),
  toc({
    filter: (level) => level <= 2,
    levelSpaceBefore: { 1: 4 },
    levelStyles: {
      1: { font: "SourceHanSansJP-Bold", size: Q(13) },
      2: { font: "SourceHanSerifJP-Regular", size: Q(11), indent: em(1.5) },
    },
  }),
  newpage(),
];

/**
 * 本を PDF として出力する。
 * @param book 組版する本。
 * @param outPath 出力先のパス。
 */
export const renderBook = async (book: Book, outPath: string) => {
  const coverPages = book.coverPath ? 1 : 0;
  const body: Body = [
    header(book.title, coverPages),
    footer(coverPages),
    ...(book.coverPath ? coverPage(book.coverPath) : []),
    ...titlePage(book),
    ...tocPage(),
  ];

  book.chapters.forEach((chapter, index) => {
    if (index > 0) {
      body.push(newpage());
    }
    body.push({
      type: "text",
      textType: "h1",
      lines: [[chapter.title]],
    });
    body.push(...chapter.blocks);
  });

  const groups = [{ body }];
  const validated = validateDocument(groups);
  if (!validated.ok) {
    throw new Error(formatValidationErrors(validated.errors));
  }

  await minitype(
    groups,
    {
      size,
      writingMode: "horizontal",
      padding: calculatePhysicalPadding(
        size,
        40,
        36,
        fontSize,
        lineHeight,
        "horizontal",
      ),
      block: blockStyles,
      command: commandStyles,
      gaps,
    },
    {
      fontDir,
      disableDefaultTransformers: true,
      blockTransformers: [captionTransformer, footnoteTransformer()],
    },
  ).save(outPath);
};
