import { Film, MonitorPlay, Package } from "lucide-react";
import { useTranslation, type TranslationKey } from "@/lib/i18n";
import type { CanvasSize } from "@/types/editor";

interface ProjectTemplate {
	id: string;
	nameKey: TranslationKey;
	descriptionKey: TranslationKey;
	icon: React.ElementType;
	canvasSize: CanvasSize;
	aspectLabel: string;
}

const TEMPLATES: ProjectTemplate[] = [
	{
		id: "social-reel",
		nameKey: "projects.template.socialReel.name",
		descriptionKey: "projects.template.socialReel.description",
		icon: Film,
		canvasSize: { width: 1080, height: 1920 },
		aspectLabel: "9:16",
	},
	{
		id: "youtube-video",
		nameKey: "projects.template.youtubeVideo.name",
		descriptionKey: "projects.template.youtubeVideo.description",
		icon: MonitorPlay,
		canvasSize: { width: 1920, height: 1080 },
		aspectLabel: "16:9",
	},
	{
		id: "product-demo",
		nameKey: "projects.template.productDemo.name",
		descriptionKey: "projects.template.productDemo.description",
		icon: Package,
		canvasSize: { width: 1920, height: 1080 },
		aspectLabel: "16:9",
	},
];

interface TemplateGalleryProps {
	onCreateFromTemplate: (name: string, canvasSize: CanvasSize) => void;
}

export function TemplateGallery({
	onCreateFromTemplate,
}: TemplateGalleryProps) {
	const { t } = useTranslation();
	return (
		<section className="mt-12">
			<h2 className="text-lg font-semibold mb-4 text-muted-foreground">
				{t("projects.template.title")}
			</h2>
			<div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
				{TEMPLATES.map((template) => (
					<button
						key={template.id}
						type="button"
						onClick={() =>
							onCreateFromTemplate(t(template.nameKey), template.canvasSize)
						}
						className="group/tpl flex flex-col items-center gap-2 p-5 rounded-lg border border-border/50 hover:border-primary/40 bg-muted/10 hover:bg-muted/30 transition-all duration-200 cursor-pointer text-center"
					>
						<template.icon className="h-6 w-6 text-muted-foreground group-hover/tpl:text-primary transition-colors" />
						<span className="text-sm font-medium">{t(template.nameKey)}</span>
						<span className="text-xs text-muted-foreground">
							{template.aspectLabel} &middot; {t(template.descriptionKey)}
						</span>
					</button>
				))}
			</div>
		</section>
	);
}
