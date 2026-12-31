import type { MediaColorSettings } from "@/types/timeline";
import { reportColorDegradation } from "./color-degradation";
import {
	isIndependentFilterProvider,
	isNativeLocalEffectProvider,
} from "@qcut/editor-core";

export function canRenderJianyingLocalEffect({
	settings,
}: {
	settings: MediaColorSettings;
}): boolean {
	const multiPass = settings.multiPass;
	return Boolean(
		settings.enabled &&
			multiPass?.enabled &&
			multiPass.fidelity === "native-local" &&
			isNativeLocalEffectProvider(multiPass.nativeEffect?.provider) &&
			multiPass.nativeEffect.resourceId
	);
}

export function blendJianyingLocalEffect({
	source,
	rendered,
	maskData,
}: {
	source: ImageData;
	rendered: Uint8Array;
	maskData?: Uint8ClampedArray;
}): ImageData {
	if (rendered.length !== source.data.length) {
		throw new Error(
			"The local JianYing filter returned the wrong number of pixels"
		);
	}
	if (maskData && maskData.length !== source.data.length) {
		throw new Error(
			"The color grading mask pixel count does not match the frame"
		);
	}
	const output = new ImageData(
		new Uint8ClampedArray(source.data),
		source.width,
		source.height
	);
	for (let index = 0; index < output.data.length; index += 4) {
		const amount = maskData ? maskData[index + 3] / 255 : 1;
		for (let channel = 0; channel < 3; channel += 1) {
			output.data[index + channel] =
				source.data[index + channel] +
				(rendered[index + channel] - source.data[index + channel]) * amount;
		}
	}
	return output;
}

export async function renderJianyingLocalEffectPreview({
	source,
	settings,
	maskData,
	frameSeed = 0,
	sourceKey,
	timestampSeconds,
}: {
	source: ImageData;
	settings: MediaColorSettings;
	maskData?: Uint8ClampedArray;
	frameSeed?: number;
	sourceKey?: string;
	timestampSeconds?: number;
}): Promise<ImageData | null> {
	if (!canRenderJianyingLocalEffect({ settings })) return null;
	const nativeEffect = settings.multiPass?.nativeEffect;
	if (!nativeEffect) return null;
	if (nativeEffect.provider === "qcut-cpu-soft-glow-v1")
		throw new Error(
			"Please reapply Cinematic Soft Light. Old experimental cards use a different strength mode."
		);
	const intensity = settings.multiPass?.intensity ?? 0;
	if (
		intensity <= 0 &&
		nativeEffect.provider !== "qcut-cpu-soft-glow-ui-snapshot-v1"
	) {
		return new ImageData(
			new Uint8ClampedArray(source.data),
			source.width,
			source.height
		);
	}
	const api = window.electronAPI?.jianyingFilterLab;
	// The retired qcut-cpu-soft-glow-v1 throws above, so it never reaches the
	// independent bridge even though the shared list still names it.
	const independent = isIndependentFilterProvider(nativeEffect.provider);
	const independentApi = window.electronAPI?.qcutIndependentFilter;
	if (independent && !independentApi)
		throw new Error("Offcut independent renderer is unavailable.");
	if (!independent && !api) return null;
	try {
		const request = {
			resourceId: nativeEffect.resourceId,
			width: source.width,
			height: source.height,
			intensity,
			...(sourceKey ? { sourceKey } : {}),
			timestampSeconds: Math.max(0, timestampSeconds ?? frameSeed / 30),
			rgba: new Uint8Array(
				source.data.buffer,
				source.data.byteOffset,
				source.data.byteLength
			),
		};
		const result = independent
			? await independentApi!.render({
					...request,
					version: nativeEffect.version,
					...(nativeEffect.maskProvider !== undefined
						? { maskProvider: nativeEffect.maskProvider }
						: {}),
				})
			: await api!.renderLocalEffect(request);
		if (
			nativeEffect.maskProvider !== undefined &&
			(!("maskProvider" in result) ||
				result.maskProvider !== nativeEffect.maskProvider)
		) {
			throw new Error(
				"The skin tone mask returned by the filter does not match the engine saved in the project."
			);
		}
		if (
			result.provider !== nativeEffect.provider ||
			result.resourceId !== nativeEffect.resourceId ||
			result.width !== source.width ||
			result.height !== source.height
		) {
			throw new Error("The local JianYing filter returned a mismatched frame");
		}
		return blendJianyingLocalEffect({
			source,
			rendered: result.rgba,
			maskData,
		});
	} catch (cause) {
		if (independent) throw cause;
		const detail = cause instanceof Error ? cause.message : String(cause);
		if (!detail.includes("processing another frame")) {
			reportColorDegradation({
				reason: "jianying-local-effect-fallback",
				detail,
			});
		}
		return null;
	}
}
