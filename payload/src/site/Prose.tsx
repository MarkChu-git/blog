import { linkOf, type LinkBlock } from "@local/blog-blocks/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import { describeLanguage } from "../../../src/utils/languages";
import type { PortableBlock, Span } from "./portable";

const SAFE = /^(?:https?:|mailto:|tel:|\/(?![/\\])|#)/iu;

const TAGS: Record<string, "code" | "del" | "em" | "strong" | "sub" | "sup" | "u"> = {
	strong: "strong",
	em: "em",
	underline: "u",
	"strike-through": "del",
	code: "code",
	sub: "sub",
	sup: "sup",
};

/** One mark around a piece of text; the first of them is the outermost. */
function marked(mark: string, block: PortableBlock, children: ReactNode): ReactNode {
	const Tag = TAGS[mark];
	if (Tag) {
		return <Tag>{children}</Tag>;
	}
	const def = block.markDefs?.find(({ _key }) => _key === mark);
	if (def?._type === "link" && typeof def.href === "string" && SAFE.test(def.href)) {
		return (
			<a href={def.href} {...(def.blank ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
				{children}
			</a>
		);
	}
	if (def?._type === "word") {
		return (
			<>
				<span
					data-word
					data-stop={def.stop || undefined}
					style={{ "--s": def.s } as unknown as CSSProperties}
				>
					{children}
				</span>
				<wbr />
			</>
		);
	}
	return children;
}

function Text({ block }: { block: PortableBlock }) {
	const of = ({ text, marks = [] }: Span) => {
		const lines = text === "\n" ? <br /> : text;
		return marks.reduceRight<ReactNode>((inner, mark) => marked(mark, block, inner), lines);
	};
	return (block.children ?? []).map((span, i) => (
		<Fragment key={span._key ?? i}>{of(span)}</Fragment>
	));
}

function CodeBlock({ block }: { block: PortableBlock }) {
	const filename = typeof block.filename === "string" ? block.filename : "";
	const language =
		typeof block.language === "string" ? describeLanguage(block.language) : undefined;
	const logo = language?.logo;
	const folder = filename.slice(0, filename.lastIndexOf("/") + 1);
	return (
		<div className="code-block">
			{filename || language ? (
				<div className="code-header">
					{logo ? (
						<svg
							className="code-logo"
							viewBox={logo.viewBox}
							style={{
								flex: "none",
								inlineSize: `${logo.width / 16}rem`,
								blockSize: `${logo.height / 16}rem`,
								...(logo.letters ? { borderRadius: 2 } : { overflow: "visible" }),
							}}
							aria-hidden="true"
						>
							{logo.letters ? <path fill={logo.letters} d="M2 2h20v20H2z" /> : null}
							<path fill={logo.color} d={logo.path} />
						</svg>
					) : null}
					{filename ? (
						<span className="code-filename">
							{folder ? <span className="code-folder">{folder}</span> : null}
							{filename.slice(folder.length)}
						</span>
					) : (
						<span className="code-lang">{language?.name}</span>
					)}
				</div>
			) : null}
			{/* nosemgrep: site.no-dangerously-set-inner-html -- Shiki output (content.ts), which escapes the code */}
			<div
				style={{ display: "contents" }}
				dangerouslySetInnerHTML={{ __html: String(block.html ?? "") }}
			/>
		</div>
	);
}

const LABELS = { note: "Note", tip: "Tip", warning: "Warning", danger: "Danger" };
const GLYPHS = { note: "i", tip: "✓", warning: "!", danger: "!" };

function Callout({ block }: { block: PortableBlock }) {
	const variant = (block.variant ?? "note") as keyof typeof LABELS;
	return (
		<aside className={`callout callout--${variant}`}>
			<span className="callout-icon" aria-hidden="true">
				{GLYPHS[variant]}
			</span>
			<span className="callout-label">{String(block.title || LABELS[variant])}</span>
			{block.body ? <p className="callout-body">{String(block.body)}</p> : null}
		</aside>
	);
}

/** The card and the player of `LinkFace.astro`; its film and quotation are not here yet. */
function LinkCard({ block }: { block: PortableBlock }) {
	const link = linkOf(block as unknown as LinkBlock);
	if (!link) {
		return null;
	}
	const { url, site, title, author, text, cover, player } = link;
	const out = { href: url, target: "_blank", rel: "noopener noreferrer" };
	const image = cover ? (
		<img className="embed-cover" src={cover.src} alt="" loading="lazy" />
	) : null;
	if (player && link.kind === "sound") {
		return (
			<figure
				className="embed embed-sound embed-row"
				style={{ "--height": `${player.height ?? 175}px` } as CSSProperties}
			>
				<details>
					<summary>
						{image}
						<span className="embed-key" aria-hidden="true">
							<svg viewBox="0 0 24 24">
								<path
									className="embed-solid"
									d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L9.7 4.9a.8.8 0 0 0-1.2.7Z"
								/>
							</svg>
						</span>
						<span className="embed-words">
							<span className="embed-title">{title}</span>
							<span className="embed-by">{author ?? site}</span>
						</span>
					</summary>
					{player.file ? (
						<audio className="embed-player" src={player.src} controls preload="none" />
					) : (
						<iframe
							className="embed-player"
							src={player.src}
							title={`${title} (${site})`}
							loading="lazy"
							allow="autoplay *; encrypted-media *; fullscreen *"
							sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation"
							referrerPolicy="strict-origin-when-cross-origin"
						/>
					)}
				</details>
				<a {...out} className="embed-out">
					<span className="embed-site">{site}</span>
				</a>
			</figure>
		);
	}
	return (
		<figure className="embed embed-page">
			<a {...out} className="embed-card">
				<span className="embed-words">
					<span className="embed-site">{site}</span>
					<span className="embed-title">{title}</span>
					{text || author ? <span className="embed-by">{text ?? author}</span> : null}
				</span>
				{image}
			</a>
		</figure>
	);
}

function Block({ block }: { block: PortableBlock }) {
	switch (block._type) {
		case "code": {
			return <CodeBlock block={block} />;
		}
		case "callout": {
			return <Callout block={block} />;
		}
		case "linkcard": {
			return <LinkCard block={block} />;
		}
		case "break": {
			return <hr />;
		}
		case "image": {
			return (
				<img
					src={String(block.src)}
					alt={String(block.alt ?? "")}
					width={Number(block.width) || undefined}
					height={Number(block.height) || undefined}
					loading="lazy"
				/>
			);
		}
		default: {
			const text = <Text block={block} />;
			if (block.style === "blockquote") {
				return (
					<blockquote>
						<p>{text}</p>
					</blockquote>
				);
			}
			const Tag = /^h[1-6]$/u.test(block.style ?? "") ? (block.style as "h2") : "p";
			return <Tag>{text}</Tag>;
		}
	}
}

/** The items of a list from `from` on, those of a deeper level inside the item before them. */
function readList(blocks: PortableBlock[], from: number): { list: ReactNode; next: number } {
	const { listItem, level = 1, start } = blocks[from];
	const items: ReactNode[] = [];
	let at = from;
	/** Another list begins where the kind changes, or the numbers do. */
	const isSame = (block: PortableBlock) =>
		(block.level ?? 1) >= level && block.listItem === listItem && block.start === undefined;
	while (at === from || (at < blocks.length && isSame(blocks[at]))) {
		const item = blocks[at];
		at += 1;
		let inner: ReactNode = null;
		if (blocks[at]?.listItem && (blocks[at].level ?? 1) > level) {
			({ list: inner, next: at } = readList(blocks, at));
		}
		items.push(
			<li key={item._key}>
				<Text block={item} />
				{inner}
			</li>,
		);
	}
	const key = blocks[from]._key;
	const list =
		listItem === "number" ? (
			<ol key={key} start={start === 1 ? undefined : start}>
				{items}
			</ol>
		) : (
			<ul key={key}>{items}</ul>
		);
	return { list, next: at };
}

/** The text of an entry, with the typography of an article (`prose.css`). */
export function Prose({ value }: { value: PortableBlock[] }) {
	const out: ReactNode[] = [];
	for (let at = 0; at < value.length;) {
		if (value[at].listItem) {
			const { list, next } = readList(value, at);
			out.push(list);
			at = next;
		} else {
			out.push(<Block key={value[at]._key} block={value[at]} />);
			at += 1;
		}
	}
	return <div className="prose">{out}</div>;
}
