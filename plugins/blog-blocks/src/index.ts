/**
 * Blog Blocks — native EmDash plugin
 *
 * Adds custom Portable Text block types to the editor (slash menu):
 *   - callout  — highlighted note/tip/warning/danger box
 *   - youtube  — YouTube embed
 *   - button   — call-to-action link button
 *
 * Site-side rendering lives in ./astro (componentsEntry), which is
 * auto-wired into every <PortableText> on the site.
 */

import type { PluginDescriptor, ResolvedPlugin } from "emdash";
import { definePlugin } from "emdash";

export function blogBlocksPlugin(): PluginDescriptor {
	return {
		id: "blog-blocks",
		version: "0.1.0",
		entrypoint: "@local/blog-blocks",
		componentsEntry: "@local/blog-blocks/astro",
		options: {},
	};
}

export function createPlugin(): ResolvedPlugin {
	return definePlugin({
		id: "blog-blocks",
		version: "0.1.0",

		admin: {
			portableTextBlocks: [
				{
					type: "callout",
					label: "Callout",
					icon: "code",
					description: "Highlighted note, tip, warning or danger box",
					fields: [
						{
							type: "select",
							action_id: "variant",
							label: "Variant",
							options: [
								{ label: "Note", value: "note" },
								{ label: "Tip", value: "tip" },
								{ label: "Warning", value: "warning" },
								{ label: "Danger", value: "danger" },
							],
						},
						{
							type: "text_input",
							action_id: "title",
							label: "Title",
							placeholder: "Optional title",
						},
						{
							type: "text_input",
							action_id: "body",
							label: "Body",
							multiline: true,
							placeholder: "Callout text…",
						},
					],
				},
				{
					type: "youtube",
					label: "YouTube Video",
					icon: "video",
					description: "Embed a YouTube video",
					placeholder: "Paste YouTube URL…",
					fields: [
						{
							type: "text_input",
							action_id: "id",
							label: "YouTube URL",
							placeholder: "https://www.youtube.com/watch?v=…",
						},
						{ type: "text_input", action_id: "title", label: "Title" },
					],
				},
				{
					type: "button",
					label: "Button",
					icon: "link",
					description: "Call-to-action link button",
					fields: [
						{ type: "text_input", action_id: "label", label: "Label" },
						{
							type: "text_input",
							action_id: "url",
							label: "URL",
							placeholder: "https://…",
						},
						{
							type: "select",
							action_id: "variant",
							label: "Style",
							options: [
								{ label: "Primary", value: "primary" },
								{ label: "Outline", value: "outline" },
							],
						},
					],
				},
			],
		},
	});
}

export default createPlugin;
