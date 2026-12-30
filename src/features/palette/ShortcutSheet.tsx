import { Kbd } from "@astryxdesign/core/Kbd";
import { colorVars, radiusVars, spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState } from "react";

import { DEFAULT_LOCALE, type Locale } from "../../i18n/locale";
import { shellStrings, type ShellStrings } from "../../i18n/shell";
import { SHORTCUTS_KEY, shortcutsEnabled } from "./shortcuts";

const styles = stylex.create({
	dialog: {
		boxSizing: "border-box",
		width: "min(24rem, calc(100vw - 2rem))",
		margin: "auto",
		padding: spacingVars["--spacing-6"],
		borderWidth: "1px",
		borderStyle: "solid",
		borderColor: colorVars["--color-border"],
		borderRadius: radiusVars["--radius-container"],
		backgroundColor: colorVars["--color-background-popover"],
		color: colorVars["--color-text-primary"],
		boxShadow: "var(--shadow-high)",
		"::backdrop": { backgroundColor: "rgb(0 0 0 / 0.4)" },
	},
	head: {
		display: "flex",
		alignItems: "center",
		justifyContent: "space-between",
		marginBlockEnd: spacingVars["--spacing-4"],
	},
	title: {
		margin: 0,
		fontSize: "1rem",
		fontWeight: 600,
		letterSpacing: "calc(var(--tracking) * -0.01em)",
	},
	close: {
		padding: spacingVars["--spacing-1"],
		// The word, not the button around it, ends where the keys do.
		margin: `calc(-1 * ${spacingVars["--spacing-1"]})`,
		borderWidth: 0,
		backgroundColor: "transparent",
		color: {
			default: colorVars["--color-text-secondary"],
			":hover": colorVars["--color-text-primary"],
		},
		fontSize: "0.8125rem",
		cursor: "pointer",
	},
	list: { margin: 0, display: "flex", flexDirection: "column", gap: spacingVars["--spacing-3"] },
	row: { display: "flex", alignItems: "center", justifyContent: "space-between" },
	label: { fontSize: "0.875rem", color: colorVars["--color-text-secondary"] },
	keys: { margin: 0, display: "inline-flex", gap: spacingVars["--spacing-1"] },
	choice: {
		display: "flex",
		alignItems: "center",
		gap: spacingVars["--spacing-2"],
		marginBlockStart: spacingVars["--spacing-5"],
		paddingBlockStart: spacingVars["--spacing-4"],
		borderTopWidth: "1px",
		borderTopStyle: "solid",
		borderTopColor: colorVars["--color-border"],
		fontSize: "0.875rem",
		cursor: "pointer",
	},
	box: { margin: 0, width: "1rem", height: "1rem", accentColor: colorVars["--color-accent"] },
});

export interface ShortcutSheetProps {
	locale?: Locale;
	isOpen: boolean;
	onClose: () => void;
}

const SHORTCUTS: { keys: string[]; name: keyof ShellStrings["sheet"]["keys"] }[] = [
	{ keys: ["mod+k", "/"], name: "search" },
	{ keys: ["j", "k"], name: "step" },
	{ keys: ["enter"], name: "open" },
	{ keys: ["t"], name: "theme" },
	{ keys: ["?"], name: "help" },
];

function setShortcutsEnabled(on: boolean): void {
	try {
		if (on) {
			localStorage.removeItem(SHORTCUTS_KEY);
		} else {
			localStorage.setItem(SHORTCUTS_KEY, "off");
		}
	} catch {
		// Storage is blocked: the choice lasts for this page only.
	}
}

/** The list of keyboard shortcuts, with the switch that turns the single-key ones off. */
export function ShortcutSheet({ locale = DEFAULT_LOCALE, isOpen, onClose }: ShortcutSheetProps) {
	const t = shellStrings[locale].sheet;
	const ref = useRef<HTMLDialogElement>(null);
	const [on, setOn] = useState(true);

	useEffect(() => {
		const dialog = ref.current;
		if (isOpen && dialog && !dialog.open) {
			setOn(shortcutsEnabled());
			dialog.showModal();
		}
		// A click outside the box closes it. The backdrop belongs to the dialog, so its clicks
		// arrive there and only the position tells them apart.
		const onClick = (e: MouseEvent) => {
			const box = dialog?.getBoundingClientRect();
			if (
				dialog &&
				box &&
				e.target === dialog &&
				(e.clientX < box.left ||
					e.clientX > box.right ||
					e.clientY < box.top ||
					e.clientY > box.bottom)
			) {
				dialog.close();
			}
		};
		dialog?.addEventListener("click", onClick);
		return () => {
			dialog?.removeEventListener("click", onClick);
		};
	}, [isOpen]);

	if (!isOpen) {
		return null;
	}
	const close = () => {
		ref.current?.close();
	};
	return (
		<dialog ref={ref} aria-label={t.title} onClose={onClose} {...stylex.props(styles.dialog)}>
			<div {...stylex.props(styles.head)}>
				<h2 {...stylex.props(styles.title)}>{t.title}</h2>
				<button type="button" onClick={close} {...stylex.props(styles.close)}>
					{t.close}
				</button>
			</div>
			<dl {...stylex.props(styles.list)}>
				{SHORTCUTS.map((s) => (
					<div key={s.name} {...stylex.props(styles.row)}>
						<dt {...stylex.props(styles.label)}>{t.keys[s.name]}</dt>
						<dd {...stylex.props(styles.keys)}>
							{s.keys.map((k) => (
								<Kbd key={k} keys={k} />
							))}
						</dd>
					</div>
				))}
			</dl>
			<label {...stylex.props(styles.choice)}>
				<input
					type="checkbox"
					checked={on}
					onChange={(e) => {
						setOn(e.target.checked);
						setShortcutsEnabled(e.target.checked);
					}}
					{...stylex.props(styles.box)}
				/>
				{t.single}
			</label>
		</dialog>
	);
}
