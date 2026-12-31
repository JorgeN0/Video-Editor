import { usePresetName } from "@/lib/i18n/preset-name";
import { ExternalLink, FolderOpen, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBodyPhotoLab } from "@/lib/portrait/use-body-photo-lab";

export function BeautyLabBodyPhoto({
	locale,
	disabled,
}: {
	locale: string;
	disabled: boolean;
}) {
	const isZh = locale.startsWith("zh");
	const showName = usePresetName();
	const photo = useBodyPhotoLab();
	const busy = Boolean(photo.pending);
	const unavailable = !photo.status?.available;
	return (
		<section
			className="flex flex-wrap items-center gap-3 border-b bg-muted/30 px-4 py-3"
			aria-label={
				isZh ? "Standalone photo body shaping" : "Independent photo body"
			}
			data-testid="beauty-lab-body-photo"
		>
			<div className="min-w-48 flex-1 space-y-1 text-xs">
				<p className="font-medium">
					{isZh
						? "Standalone photo body shaping (CPU)"
						: "Independent photo body (CPU)"}
				</p>
				<p className="text-muted-foreground">
					{isZh
						? "Single photo - 21 adjustments - local editing and hip contour - compare with original - PNG export"
						: "Single photo · 21 controls · Local edits and glute contours · Original comparison · PNG export"}
				</p>
				{!photo.desktop && (
					<p className="text-muted-foreground">
						{isZh
							? "Open this in the Offcut desktop app."
							: "Open in Offcut Desktop."}
					</p>
				)}
				{photo.status && unavailable && (
					<p className="text-muted-foreground">
						{showName(photo.status.message ?? "")}
					</p>
				)}
				{photo.error && <p role="alert">{showName(photo.error)}</p>}
			</div>
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={disabled || busy || !photo.desktop}
				onClick={() => void photo.execute({ operation: "chooseRuntime" })}
			>
				<FolderOpen size={16} />
				{isZh ? "Choose local resources" : "Choose local resources"}
			</Button>
			<Button
				type="button"
				size="sm"
				disabled={disabled || busy || unavailable}
				onClick={() => void photo.execute({ operation: "open" })}
			>
				{busy ? (
					<Loader2 className="animate-spin" size={16} />
				) : (
					<ExternalLink size={16} />
				)}
				{isZh ? "Open photo body shaping" : "Open photo body"}
			</Button>
			{photo.status?.windowOpen && (
				<Button
					type="button"
					size="sm"
					variant="text"
					disabled={disabled || busy}
					onClick={() => void photo.execute({ operation: "close" })}
				>
					{isZh ? "Close photo window" : "Close photo window"}
				</Button>
			)}
		</section>
	);
}
