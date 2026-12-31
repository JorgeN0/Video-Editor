import type { JianyingTransitionGroup } from "./catalog-types.js";

export const JIANYING_TRANSITION_GROUPS = [
	{ id: "all", label: "All" },
	{ id: "ai-one-take", label: "AI One Take" },
	{ id: "dissolve", label: "Dissolve" },
	{ id: "split", label: "Split" },
	{ id: "glitch", label: "Glitch" },
	{ id: "light", label: "Light effects" },
	{ id: "emoji", label: "Interactive emoji" },
	{ id: "slideshow", label: "Slideshow" },
	{ id: "blur", label: "Blur" },
	{ id: "distortion", label: "Distortion" },
	{ id: "shooting", label: "Shooting" },
	{ id: "camera", label: "Camera moves" },
	{ id: "natural", label: "Nature" },
	{ id: "variety", label: "Variety" },
	{ id: "mg", label: "MG animation" },
] as const satisfies ReadonlyArray<{
	id: "all" | JianyingTransitionGroup;
	label: string;
}>;
