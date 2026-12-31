import { presetName } from "@/lib/i18n/preset-name";
import { MEDIA_CATALOG } from "../../../../../../../../electron/native-pipeline/transitions/independent-catalog";
import { INDEPENDENT_TRANSITIONS } from "../../../../../../../../electron/native-pipeline/transitions/independent-presets";
import {
	JIANYING_TRANSITION_GROUPS,
	JIANYING_TRANSITIONS,
	type JianyingTransitionDefinition,
} from "../../../../../../../../electron/jianying-transition/jianying-transition-catalog";
import {
	defineTransitionPreset,
	type TransitionPreset,
} from "./transition-preset-types";

const LOCAL_GROUP_LABELS = new Map(
	JIANYING_TRANSITION_GROUPS.map((group) => [group.id, group.label])
);

export const JIANYING_LOCAL_TRANSITION_PRESETS: TransitionPreset[] =
	JIANYING_TRANSITIONS.filter(
		(transition) => transition.runtimeKind === "transition-segment"
	).map((transitionValue, index) => {
		const transition: JianyingTransitionDefinition = transitionValue;
		const independent = INDEPENDENT_TRANSITIONS.find(
			({ nativeId, packageHash }) =>
				nativeId === transition.id && packageHash === transition.metadataMd5
		);
		const optional = MEDIA_CATALOG.find(
			({ nativeId, packageHash }) =>
				nativeId === transition.id && packageHash === transition.metadataMd5
		);
		const groupLabel =
			LOCAL_GROUP_LABELS.get(transition.group) ?? transition.group;
		const name = independent?.name ?? optional?.name ?? transition.name;
		// Descriptions are English prose, so they carry the English name.
		const shownName = presetName({ name, locale: "en" });
		return defineTransitionPreset({
			id: transition.id,
			name,
			localizedName: transition.localizedName,
			category: "lab",
			type: transition.preview.type,
			clipType: transition.preview.clipType,
			direction: transition.preview.direction,
			maskShape: transition.preview.maskShape,
			tuning: transition.preview.tuning,
			defaultDuration: transition.defaultDuration,
			backend: "jianying-local",
			jianyingGroup: transition.group,
			jianyingGroupLabel: groupLabel,
			packageHash: transition.metadataMd5,
			description: optional
				? `After you import local transition assets, ${shownName.trim()} is rendered by Offcut's own C++ engine. Without them, the local JianYing runtime is used.`
				: independent
					? `${shownName} is rendered by Offcut's own C++ engine. JianYing does not need to be installed.`
					: `${shownName} is rendered by the local JianYing runtime. Offcut does not bundle or upload JianYing effect files.`,
			tags: [
				...(optional
					? [optional.id, "Offcut C++", "本地转场素材"]
					: independent
						? [independent.id, "Offcut C++"]
						: []),
				transition.resourceId,
				transition.metadataMd5,
				transition.family,
				groupLabel,
				transition.runtimeKind,
				transition.overlap ? "overlap" : "non-overlap",
			],
			premium: transition.access === "vip",
			popular: index < 6,
			latest: true,
		});
	});
