import { usePresetName } from "@/lib/i18n/preset-name";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JianyingPortraitAdjustmentStatus } from "@/types/electron";
import { cn } from "@/lib/utils";

export function PortraitRuntimeStatus({
	status,
	loading,
	locale,
	onRefresh,
}: {
	status: JianyingPortraitAdjustmentStatus | null;
	loading: boolean;
	locale: string;
	onRefresh: () => void;
}) {
	const showName = usePresetName();
	const ready = status?.available === true;
	return (
		<div
			className="flex items-center justify-between gap-2 border-b pb-3"
			data-testid="jianying-portrait-runtime-status"
		>
			<div
				className="min-w-0"
				title={status?.message && showName(status.message)}
			>
				<div className="flex items-center gap-2 text-xs">
					<span
						className={cn(
							"size-1.5 rounded-full",
							ready ? "bg-emerald-500" : "bg-muted-foreground"
						)}
					/>
					<span>
						{locale === "zh" ? "Local face retouch" : "Local retouch"}
					</span>
					{status?.offlineReady ? (
						<span className="text-[10px] text-emerald-600 dark:text-emerald-400">
							{locale === "zh" ? "Ready offline" : "Offline ready"}
						</span>
					) : null}
				</div>
				{!ready || !status?.offlineReady || loading ? (
					<p className="mt-1 break-words text-[10px] text-muted-foreground">
						{loading
							? locale === "zh"
								? "Checking runtime..."
								: "Checking runtime..."
							: status?.message
								? showName(status.message)
								: locale === "zh"
									? "macOS desktop app only"
									: "macOS desktop only"}
					</p>
				) : null}
			</div>
			<Button
				type="button"
				variant="text"
				size="icon"
				className="size-7 shrink-0"
				onClick={onRefresh}
				onKeyDown={(event) => event.stopPropagation()}
				disabled={loading}
				aria-label={locale === "zh" ? "Recheck runtime" : "Refresh runtime"}
				title={locale === "zh" ? "Recheck runtime" : "Refresh runtime"}
			>
				<RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
			</Button>
		</div>
	);
}
