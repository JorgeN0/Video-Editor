import { useEffect, useState } from "react";
import { useLocaleStore } from "@/stores/locale-store";
import type { BeautyLabIndependentStatus } from "@/types/electron";
import { onBeautyRuntimeInstalled } from "./independent-runtime-events";

interface IndependentPortraitRuntimeState {
	status: BeautyLabIndependentStatus | null;
	error: string | null;
	loading: boolean;
}

export function useIndependentPortraitStatus({
	enabled,
}: {
	enabled: boolean;
}) {
	const locale = useLocaleStore((state) => state.locale);
	const [state, setState] = useState<IndependentPortraitRuntimeState>({
		status: null,
		error: null,
		loading: enabled,
	});
	useEffect(() => {
		if (!enabled) return;
		let generation = 0;
		async function refresh() {
			const current = ++generation;
			setState({ status: null, error: null, loading: true });
			try {
				const inspect = window.electronAPI?.beautyLab?.inspectIndependent;
				if (!inspect) throw new Error("Requires Offcut Desktop");
				const result = await inspect();
				const status =
					locale === "zh" && result.runtimeSetup
						? {
								...result,
								message:
									result.runtimeSetup === "install"
										? 'In the "Local models" menu, select "Install face retouch runtime and video tracking".'
										: "Check the custom face retouch runtime and Python paths.",
							}
						: result;
				if (current === generation)
					setState({ status, error: null, loading: false });
			} catch (error) {
				if (current === generation)
					setState({
						status: null,
						error: error instanceof Error ? error.message : String(error),
						loading: false,
					});
			}
		}
		const unsubscribe = onBeautyRuntimeInstalled({ refresh });
		void refresh();
		return () => {
			generation++;
			unsubscribe();
			setState({ status: null, error: null, loading: true });
		};
	}, [enabled, locale]);
	return enabled ? state : { status: null, error: null, loading: false };
}
