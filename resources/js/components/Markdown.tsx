import type { ReactNode } from 'react';

/**
 * The slice of Markdown a card description understands: headings, lists,
 * quotes, rules, fenced and inline code, links, bold and italic. Task list
 * markers (`- [ ]`) stay as the plain text they are written as.
 *
 * It builds React elements, never HTML, so there is nothing to sanitise: text
 * a user types can only ever become text. The one opening left is the link
 * target, and `hrefOf` keeps that to http, https, mailto and in-app paths.
 */
export default function Markdown({ text, className = '' }: { text: string; className?: string }) {
    return <div className={`flex flex-col gap-3 text-sm text-text ${className}`}>{blocksOf(text).map(render)}</div>;
}

type Block =
    | { kind: 'heading'; key: string; level: number; text: string }
    | { kind: 'paragraph'; key: string; lines: string[] }
    | { kind: 'quote'; key: string; lines: string[] }
    | { kind: 'code'; key: string; lines: string[] }
    | { kind: 'list'; key: string; ordered: boolean; items: string[] }
    | { kind: 'rule'; key: string };

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^\s{0,3}[-*+]\s+(.*)$/;
const NUMBER = /^\s{0,3}\d{1,9}[.)]\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const FENCE = /^\s{0,3}(```|~~~)/;

function blocksOf(text: string): Block[] {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const blocks: Block[] = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];
        const key = `b${index}`;

        if (line.trim() === '') {
            index += 1;
            continue;
        }

        if (FENCE.test(line)) {
            const fence = line.trim().slice(0, 3);
            const code: string[] = [];
            index += 1;
            while (index < lines.length && !lines[index].trim().startsWith(fence)) {
                code.push(lines[index]);
                index += 1;
            }
            // An unclosed fence runs to the end of the text, as it does elsewhere.
            index += 1;
            blocks.push({ kind: 'code', key, lines: code });
            continue;
        }

        if (RULE.test(line)) {
            blocks.push({ kind: 'rule', key });
            index += 1;
            continue;
        }

        const heading = HEADING.exec(line);
        if (heading) {
            blocks.push({ kind: 'heading', key, level: heading[1].length, text: heading[2] });
            index += 1;
            continue;
        }

        const quote = QUOTE.exec(line);
        if (quote) {
            const quoted = [quote[1]];
            index += 1;
            while (index < lines.length && QUOTE.test(lines[index])) {
                quoted.push(QUOTE.exec(lines[index])![1]);
                index += 1;
            }
            blocks.push({ kind: 'quote', key, lines: quoted });
            continue;
        }

        const bullet = BULLET.exec(line);
        const number = NUMBER.exec(line);
        if (bullet || number) {
            const ordered = !bullet;
            const pattern = ordered ? NUMBER : BULLET;
            const items: string[] = [(bullet ?? number)![1]];
            index += 1;
            while (index < lines.length && pattern.test(lines[index])) {
                items.push(pattern.exec(lines[index])![1]);
                index += 1;
            }
            blocks.push({ kind: 'list', key, ordered, items });
            continue;
        }

        const paragraph: string[] = [];
        while (
            index < lines.length &&
            lines[index].trim() !== '' &&
            !HEADING.test(lines[index]) &&
            !BULLET.test(lines[index]) &&
            !NUMBER.test(lines[index]) &&
            !QUOTE.test(lines[index]) &&
            !RULE.test(lines[index]) &&
            !FENCE.test(lines[index])
        ) {
            paragraph.push(lines[index]);
            index += 1;
        }
        blocks.push({ kind: 'paragraph', key, lines: paragraph });
    }

    return blocks;
}

const headings: Record<number, string> = {
    1: 'text-lg font-semibold tracking-tight',
    2: 'text-base font-semibold tracking-tight',
    3: 'text-sm font-semibold',
    4: 'text-sm font-semibold',
    5: 'text-sm font-semibold text-text-muted',
    6: 'text-sm font-semibold text-text-muted',
};

function render(block: Block): ReactNode {
    switch (block.kind) {
        case 'heading': {
            const Tag = `h${Math.min(block.level + 2, 6)}` as 'h3';

            return (
                <Tag key={block.key} className={headings[block.level]}>
                    {inline(block.text, block.key)}
                </Tag>
            );
        }
        case 'paragraph':
            return (
                <p key={block.key} className="break-words">
                    {softBreaks(block.lines, block.key)}
                </p>
            );
        case 'quote':
            return (
                <blockquote key={block.key} className="border-l-2 border-border-strong pl-3 text-text-muted">
                    {softBreaks(block.lines, block.key)}
                </blockquote>
            );
        case 'code':
            return (
                <pre
                    key={block.key}
                    className="overflow-x-auto rounded-md border border-border bg-surface-sunken p-3 text-xs"
                >
                    <code>{block.lines.join('\n')}</code>
                </pre>
            );
        case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';

            return (
                <Tag
                    key={block.key}
                    className={`flex flex-col gap-1 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
                >
                    {block.items.map((item, position) => (
                        <li key={`${block.key}-${position}`} className="break-words">
                            {inline(item, `${block.key}-${position}`)}
                        </li>
                    ))}
                </Tag>
            );
        }
        case 'rule':
            return <hr key={block.key} className="border-border" />;
    }
}

/** A single newline inside a paragraph is a line break here: notes are typed that way. */
function softBreaks(lines: string[], key: string): ReactNode[] {
    return lines.flatMap((line, position) =>
        position === 0
            ? inline(line, `${key}-${position}`)
            : [<br key={`${key}-br${position}`} />, ...inline(line, `${key}-${position}`)],
    );
}

const INLINE = /`([^`]+)`|\[([^\]]*)\]\(([^()\s]*)\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\*([\s\S]+?)\*|_([\s\S]+?)_/g;

function inline(text: string, key: string): ReactNode[] {
    const nodes: ReactNode[] = [];
    let last = 0;
    let position = 0;

    for (const match of text.matchAll(INLINE)) {
        if (match.index > last) {
            nodes.push(text.slice(last, match.index));
        }
        last = match.index + match[0].length;
        const [, code, linkText, linkHref, strongStar, strongScore, emStar, emScore] = match;
        const id = `${key}-i${position}`;
        position += 1;

        if (code !== undefined) {
            nodes.push(
                <code key={id} className="rounded-sm bg-surface-sunken px-1 py-0.5 text-[0.8125rem]">
                    {code}
                </code>,
            );
            continue;
        }
        if (linkText !== undefined) {
            const href = hrefOf(linkHref);
            nodes.push(
                href ? (
                    <a
                        key={id}
                        href={href}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="rounded-sm text-accent-text underline underline-offset-2 hover:no-underline"
                    >
                        {inline(linkText, id)}
                    </a>
                ) : (
                    match[0]
                ),
            );
            continue;
        }
        const strong = strongStar ?? strongScore;
        if (strong !== undefined) {
            nodes.push(
                <strong key={id} className="font-semibold">
                    {inline(strong, id)}
                </strong>,
            );
            continue;
        }
        nodes.push(<em key={id}>{inline((emStar ?? emScore)!, id)}</em>);
    }

    nodes.push(text.slice(last));

    return nodes;
}

/** Only targets a browser can safely open: no `javascript:`, no `data:`. */
function hrefOf(raw: string): string | null {
    const url = raw.trim();
    if (url === '') {
        return null;
    }
    if (url.startsWith('/')) {
        return url;
    }

    try {
        return ['http:', 'https:', 'mailto:'].includes(new URL(url).protocol) ? url : null;
    } catch {
        return null;
    }
}
