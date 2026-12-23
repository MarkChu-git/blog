import { createFileRoute } from "@tanstack/react-router";

import { localePath } from "../../../../src/i18n/locale";
import { pageStrings } from "../../../../src/i18n/page";
import { HomePage } from "../../../../src/ui/home/HomePage";
import { Thought, Thoughts } from "../../../../src/ui/home/Thoughts";
import { loadHome } from "../../site/content.functions";
import { Prose } from "../../site/Prose";
import { Site } from "../../site/Site";

export const Route = createFileRoute("/{-$locale}/")({
	loader: ({ context }) => loadHome({ data: context.locale }),
	component: Home,
});

function Home() {
	const data = Route.useLoaderData();
	const { locale, siteTitle, tagline, thoughts } = data;
	const t = pageStrings[locale].home;
	return (
		<Site
			frame={data}
			path="/"
			title={siteTitle}
			description={`${t.meta}${locale === "zh" ? "" : " "}${tagline}`}
		>
			<HomePage
				locale={locale}
				name={siteTitle}
				tagline={tagline}
				hasAbout={data.hasAbout}
				series={data.series}
				posts={data.posts}
				adminHref="/admin"
				thoughts={
					thoughts.length > 0 ? (
						<Thoughts
							locale={locale}
							label={t.notes}
							dates={thoughts.map(({ date }) => date)}
							said={data.said}
						>
							{thoughts.map(({ id, look, content, more }, i) => (
								<Thought
									key={id}
									i={i}
									look={look}
									locale={locale}
									rest={more ? `${localePath(locale, "/notes")}#${id}` : undefined}
								>
									<Prose value={content} />
								</Thought>
							))}
						</Thoughts>
					) : undefined
				}
			/>
		</Site>
	);
}
