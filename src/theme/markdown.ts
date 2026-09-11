// minitype が highlight.js に登録するのは lowlight の common セットである。
// all で判定すると dockerfile のように登録されていない言語を通してしまう。
import { common as commonLanguages, createLowlight } from "lowlight";

import {
  all,
  type Block,
  type CompositeFont,
  type BlockStyleRecord,
  box,
  cmyk,
  code,
  easytable,
  type CommandStyleRecord,
  em,
  fill,
  H,
  left,
  type MarkdownMapping,
  p,
  physical,
  Q,
  solid,
} from "@minitype/minitype";

/** 見出しと罫線に使う色。 */
export const keyColor = cmyk(85, 55, 0, 20);

/** コードブロックの背景色。 */
export const codeBgColor = cmyk(4, 2, 0, 4);

// 約物クラスには全角の句読点も含まれる。クラスごと SourceCodePro に送ると
// 「。」「、」が字形なしになるため、ASCII の記号と空白だけを文字単位で指定する。
const asciiSymbols = " !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";

const monospaceChars: Record<string, { font: string }> = Object.fromEntries(
  [...asciiSymbols].map((char) => [char, { font: "SourceCodePro-Regular" }]),
);

/**
 * コード用の合成フォント。SourceCodePro に日本語の字形がないため、
 * 欧文と ASCII 記号を SourceCodePro に割り当て、残りをゴシック体で受ける。
 */
export const codeFont: CompositeFont = {
  latin: { font: "SourceCodePro-Regular" },
  default: { font: "SourceHanSansJP-Regular", scale: em(0.95) },
  chars: monospaceChars,
};

/** message コンテナの背景色。 */
export const messageBgColor = cmyk(6, 0, 12, 2);

/** message alert コンテナの背景色。 */
export const alertBgColor = cmyk(0, 10, 10, 2);

/**
 * Zenn の :::message コンテナを、左罫線と背景色を持つボックスに変換する。
 * 第2引数に alert が付いた場合は警告用の配色にする。
 */
const messageContainer = (blocks: Block[], args: string[]): Block => {
  const isAlert = args.includes("alert");
  return box(blocks, {
    padding: physical(3, 4),
    borderRadius: 2,
    border: left(solid(1.2, isAlert ? cmyk(0, 70, 60, 10) : keyColor)),
    background: [fill(isAlert ? alertBgColor : messageBgColor)],
  });
};

/** `:::details` を、見出し付きの展開済みボックスへ変換する。 */
const detailsContainer = (blocks: Block[], args: string[]): Block => {
  const title = args.join(" ").trim() || "詳細";
  return box(
    [
      p(title, {
        font: "SourceHanSansJP-Bold",
        size: Q(11),
        firstIndent: 0,
        effects: [fill(keyColor)],
      }),
      ...blocks,
    ],
    {
      padding: physical(3, 4),
      borderRadius: 2,
      border: left(solid(0.6, keyColor)),
      background: [fill(messageBgColor)],
    },
  );
};

/**
 * mermaid のコードフェンスを、図の代わりに置くプレースホルダに変換する。
 * minitype は mermaid を描画しないため、図が抜け落ちたことが紙面で分かるようにする。
 */
const mermaidPlaceholder = (source: string): Block =>
  box(
    [
      p("図（mermaid・PDF では未描画）", {
        font: "SourceHanSansJP-Bold",
        size: Q(11),
        firstIndent: 0,
        effects: [fill(keyColor)],
      }),
      code(source, "text"),
    ],
    {
      padding: physical(3, 4),
      borderRadius: 2,
      border: all(solid(0.2, keyColor)),
    },
  );

// Zenn は ```ts:vite.config.ts のようにコロンでファイル名を続けられる。
// highlight.js はこの形の言語名を知らないため、コロンの前後で切り分ける。
const lowlight = createLowlight(commonLanguages);

const splitLang = (lang?: string): { lang: string; title?: string } => {
  if (!lang) {
    return { lang: "text" };
  }
  const [name, ...rest] = lang.split(":");
  const title = rest.join(":");
  return {
    lang: lowlight.registered(name) ? name : "text",
    title: title.length > 0 ? title : undefined,
  };
};

/** コードブロックを背景色付きのボックスで囲む。ファイル名があれば上に添える。 */
const codeBlock = (source: string, rawLang?: string): Block => {
  const { lang, title } = splitLang(rawLang);
  const inner: Block[] = [];
  if (title) {
    inner.push(
      p(title, {
        font: codeFont,
        size: Q(10),
        firstIndent: 0,
        effects: [fill(cmyk(0, 0, 0, 60))],
      }),
    );
  }
  inner.push(code(source, lang));
  return box(inner, {
    padding: physical(3, 4),
    borderRadius: 2,
    background: [fill(codeBgColor)],
  });
};


/**
 * Markdown の表を easytable に変換する。
 * セル内は行長が短く、両端揃えにすると字間が開くため左揃えにする。
 */
const tableBlock: NonNullable<MarkdownMapping["table"]> = (header, rows) =>
  easytable([header, ...rows], {
    style: {
      cellPadding: physical(1.5, 2.5),
      textStyle: (rowIndex: number) => ({
        font:
          rowIndex === 0 ? "SourceHanSansJP-Bold" : "SourceHanSerifJP-Regular",
        size: Q(11),
        lineHeight: H(15),
        align: "left" as const,
        firstIndent: 0,
      }),
    },
  });

/** Zenn の Markdown を minitype のブロックへ変換するマッピング。 */
export const mapping: MarkdownMapping = {
  containers: {
    details: detailsContainer,
    message: messageContainer,
  },
  code: (source, lang) =>
    lang === "mermaid" ? mermaidPlaceholder(source) : codeBlock(source, lang),
  table: tableBlock,
};

/** 本文で使うブロックのスタイル。 */
export const blockStyles: BlockStyleRecord = {
  paragraph: {
    font: "SourceHanSerifJP-Regular",
    size: Q(13),
    lineHeight: em(1.75),
    firstIndent: em(1),
    effects: [fill(cmyk(0, 0, 0, 100))],
  },
  h1: {
    font: "SourceHanSansJP-Bold",
    size: Q(26),
    lineHeight: em(1.4),
    firstIndent: 0,
    effects: [fill(keyColor)],
  },
  h2: {
    font: "SourceHanSansJP-Bold",
    size: Q(17),
    lineHeight: em(1.4),
    firstIndent: 0,
    effects: [fill(keyColor)],
  },
  h3: {
    font: "SourceHanSansJP-Bold",
    size: Q(14),
    lineHeight: em(1.4),
    firstIndent: 0,
    effects: [fill(keyColor)],
  },
  h4: {
    font: "SourceHanSansJP-Bold",
    size: Q(13),
    firstIndent: 0,
    effects: [fill(keyColor)],
  },
  li1: {
    font: "SourceHanSerifJP-Regular",
    size: Q(13),
    lineHeight: em(1.6),
    indent: em(1.5),
    firstIndent: em(-1),
  },
  li2: {
    font: "SourceHanSerifJP-Regular",
    size: Q(13),
    lineHeight: em(1.6),
    indent: em(3),
    firstIndent: em(-1),
  },
  li3: {
    font: "SourceHanSerifJP-Regular",
    size: Q(13),
    lineHeight: em(1.6),
    indent: em(4.5),
    firstIndent: em(-1),
  },
  code: {
    font: codeFont,
    size: Q(10),
    lineHeight: em(1.45),
    firstIndent: 0,
  },
  caption: {
    font: "SourceHanSansJP-Regular",
    size: Q(11),
    firstIndent: 0,
    align: "center",
  },
  footnote: {
    font: "SourceHanSerifJP-Regular",
    size: Q(10),
    firstIndent: 0,
  },
};

/** インラインコマンドのスタイル。b は太字、c はインラインコード。 */
export const commandStyles: CommandStyleRecord = {
  b: { font: "SourceHanSansJP-Bold" },
  c: {
    font: codeFont,
    size: Q(12),
    effects: [fill(cmyk(0, 60, 60, 30))],
  },
};
