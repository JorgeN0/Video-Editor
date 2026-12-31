import {
	ApertureIcon,
	BlendIcon,
	CameraIcon,
	FlameIcon,
	FocusIcon,
	GalleryHorizontalIcon,
	HeartIcon,
	MoveIcon,
	PartyPopperIcon,
	ScanLineIcon,
	SmileIcon,
	SparklesIcon,
	StarIcon,
	SunIcon,
	WandSparklesIcon,
	WavesIcon,
	ZapIcon,
	type LucideIcon,
} from "lucide-react";
import type { TransitionCategory } from "./transition-presets";

export interface TransitionCategoryItem {
	id: TransitionCategory;
	label: string;
	icon: LucideIcon;
}

export const transitionStandaloneCategories: TransitionCategoryItem[] = [
	{ id: "favorites", label: "Favorites", icon: HeartIcon },
];

export const transitionEffectCategories: TransitionCategoryItem[] = [
	{ id: "all", label: "All", icon: SparklesIcon },
	{ id: "popular", label: "Trending", icon: FlameIcon },
	{ id: "latest", label: "Latest", icon: StarIcon },
	{ id: "dissolve", label: "Dissolve", icon: BlendIcon },
	{ id: "natural", label: "Nature", icon: FocusIcon },
	{ id: "slideshow", label: "Slideshow", icon: GalleryHorizontalIcon },
	{ id: "split", label: "Split", icon: ScanLineIcon },
	{ id: "blur", label: "Blur", icon: ApertureIcon },
	{ id: "camera", label: "Camera moves", icon: MoveIcon },
	{ id: "shooting", label: "Shooting", icon: CameraIcon },
	{ id: "distortion", label: "Distortion", icon: WavesIcon },
	{ id: "light", label: "Light effects", icon: SunIcon },
	{ id: "glitch", label: "Glitch", icon: ZapIcon },
	{ id: "variety", label: "Variety", icon: PartyPopperIcon },
	{ id: "mg", label: "MG animation", icon: WandSparklesIcon },
	{ id: "emoji", label: "Interactive emoji", icon: SmileIcon },
];
