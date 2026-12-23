"use client";

import {
	Banner,
	LeaveWithoutSaving,
	useAllFormFields,
	useField,
	useFormModified,
	useTranslation,
} from "@payloadcms/ui";
import { useEffect, useState } from "react";

/** Says which form is saving, so that it can be told from the same entry in another tab. */
function useTabName() {
	const [name] = useState(() => crypto.randomUUID());
	const [fields] = useAllFormFields();
	const { setValue } = useField<string>({ path: "tab" });
	const current: unknown = fields.tab?.value;
	// The form replaces what is in it when it is opened and after a save, and there is no tab in
	// that. It can do so in the same breath as this, so look again whenever anything has changed.
	useEffect(() => {
		if (current !== name) {
			setValue(name, true);
		}
	}, [current, fields, name, setValue]);
}

/** Saving takes a second. After this long something is wrong. */
const LATE = 5000;

/**
 * Payload says "saved a minute ago" also while nothing is being saved, and lets one leave. This
 * says so for as long as something written here is not in the database, and asks before it is
 * lost.
 */
export function SaveState() {
	useTabName();
	const isModified = useFormModified();
	const [fields] = useAllFormFields();
	const { i18n } = useTranslation();
	const [isLate, setIsLate] = useState(false);
	useEffect(() => {
		if (!isModified) {
			setIsLate(false);
			return;
		}
		const timer = setTimeout(() => setIsLate(true), LATE);
		return () => clearTimeout(timer);
	}, [fields, isModified]);
	return (
		<>
			<LeaveWithoutSaving disablePreventLeave={!isModified} />
			{isModified && isLate ? (
				<Banner type="danger">
					{i18n.language.startsWith("zh")
						? "有改动还没有保存。如果一直这样，请先复制你写的内容，再刷新页面。"
						: "Not saved yet. If this stays, copy what you have written and reload the page."}
				</Banner>
			) : null}
		</>
	);
}
