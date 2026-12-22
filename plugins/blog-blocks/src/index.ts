/**
 * Blog Blocks — native EmDash plugin
 *
 * Adds custom Portable Text block types to the editor (slash menu):
 *
 * - Callout — highlighted note/tip/warning/danger box
 * - Link — any link: a song, a film, a post, a tool, a page (./link)
 * - Youtube — YouTube embed
 * - Button — call-to-action link button
 *
 * Site-side rendering lives in ./astro (componentsEntry), which is auto-wired into every
 * <PortableText> on the site.
 */

import {
	definePlugin,
	type ContentHookEvent,
	type PluginContext,
	type PluginDescriptor,
	type ResolvedPlugin,
} from "emdash";

import { fillLinks } from "./link/save";

export function blogBlocksPlugin(): PluginDescriptor {
	return {
		id: "blog-blocks",
		version: "0.1.0",
		entrypoint: "@local/blog-blocks",
		componentsEntry: "@local/blog-blocks/astro",
		options: {},
	};
}

/** Gives the links in an entry what they are shown with. */
const beforeSave = async ({ content, locale }: ContentHookEvent, ctx: PluginContext) =>
	(await fillLinks(content, ctx, locale)) ? content : undefined;

export function createPlugin(): ResolvedPlugin {
	return definePlugin({
		id: "blog-blocks",
		version: "0.1.0",
		// Any site may be linked to, so there is no list of hosts. EmDash refuses internal ones.
		capabilities: ["content:write", "network:request:unrestricted", "media:write"],

		hooks: {
			"content:beforeSave": {
				timeout: 30_000,
				errorPolicy: "continue",
				handler: beforeSave,
			},
		},

		admin: {
			portableTextBlocks: [
				{
					type: "linkcard",
					label: "Link",
					icon: "link",
					description: "Embed music, a video, a post, a map or any page by its link",
					placeholder: "Paste a link…",
					fields: [
						{
							type: "text_input",
							action_id: "id",
							label: "Link",
							placeholder: "https://music.apple.com/…",
						},
						{
							type: "text_input",
							action_id: "title",
							label: "Title",
							placeholder: "Leave empty to use the site's own",
						},
						{
							type: "text_input",
							action_id: "text",
							label: "Text",
							multiline: true,
							placeholder: "Leave empty to use the site's own",
						},
					],
				},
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
