import { useCallback, useEffect, useState } from "react";
import type {
	JianyingFilterLabCategorySummary,
	JianyingFilterLabFilterSummary,
} from "@/types/electron";

interface JianyingFilterLabState {
	checking: boolean;
	count: number;
	cachedCount: number;
	availableCount: number;
	filters: JianyingFilterLabFilterSummary[];
	categories: JianyingFilterLabCategorySummary[];
	error: string;
}

const EMPTY_CATALOG: Omit<JianyingFilterLabState, "checking" | "error"> = {
	count: 0,
	cachedCount: 0,
	availableCount: 0,
	filters: [],
	categories: [],
};

export function useJianyingFilterLab() {
	const [state, setState] = useState<JianyingFilterLabState>({
		checking: true,
		...EMPTY_CATALOG,
		error: "",
	});
	const load = useCallback(async ({ refresh }: { refresh: boolean }) => {
		const api = window.electronAPI?.jianyingFilterLab;
		if (!api) {
			setState({
				checking: false,
				...EMPTY_CATALOG,
				error: "Filter Lab is only available in the Offcut desktop app",
			});
			return null;
		}
		setState((current) => ({ ...current, checking: true, error: "" }));
		try {
			const result = await api.list({ refresh });
			// Only filters with a package on this computer are listed.
			const filters = result.filters.filter(
				({ cacheStatus }) => cacheStatus !== "uncached"
			);
			setState({
				checking: false,
				count: filters.length,
				cachedCount: result.cachedCount,
				availableCount: result.availableCount,
				filters,
				categories: result.categories.flatMap((category) => {
					const total = filters.filter(({ categories }) =>
						categories.includes(category.name)
					).length;
					return total > 0 ? [{ ...category, total }] : [];
				}),
				error: "",
			});
			return result;
		} catch (cause) {
			setState({
				checking: false,
				...EMPTY_CATALOG,
				error: cause instanceof Error ? cause.message : String(cause),
			});
			return null;
		}
	}, []);
	const refresh = useCallback(() => load({ refresh: true }), [load]);
	useEffect(() => {
		void load({ refresh: false });
		const api = window.electronAPI?.jianyingFilterLab;
		return api?.onCatalogChanged?.(() => {
			void load({ refresh: false });
		});
	}, [load]);

	return { ...state, refresh };
}
