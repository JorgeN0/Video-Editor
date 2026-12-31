import { useRef, useState } from "react";
import {
	ChevronDown,
	CirclePlus,
	FileUp,
	Layers,
	Plus,
	Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { parseLutFile } from "@/lib/color/color-lut";
import { cn } from "@/lib/utils";
import { useAdjustmentLut } from "./adjustments/use-adjustment-lut";

type AdjustmentShelf = "mine" | "lut";

export function AdjustmentsView() {
	const fileInput = useRef<HTMLInputElement>(null);
	const [activeShelf, setActiveShelf] = useState<AdjustmentShelf>("mine");
	const { applyLut, createAdjustment, target } = useAdjustmentLut();

	const importLut = async ({ file }: { file: File }) => {
		try {
			const parsed = parseLutFile({
				text: await file.text(),
				fallbackName: file.name,
			});
			applyLut({
				name: parsed.name,
				cube: parsed.cube,
				layerName: `LUT - ${parsed.name}`,
				successMessage: `Imported ${parsed.name} into the adjustment layer`,
			});
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "Could not import LUT"
			);
		}
	};

	return (
		<div className="flex h-full min-h-0" data-testid="adjustments-view">
			<aside className="w-[92px] shrink-0 border-r border-border/50 p-1.5">
				<Button
					type="button"
					variant="secondary"
					size="sm"
					className="mb-2 h-7 w-full justify-start gap-1 rounded-sm px-2 text-[11px] text-primary"
					onClick={() => createAdjustment()}
				>
					<Plus className="size-3" />
					New adjustment
				</Button>
				<button
					type="button"
					className={cn(
						"mb-1 flex h-7 w-full items-center justify-between rounded-sm px-2 text-left text-[11px] font-medium transition-colors",
						activeShelf === "mine"
							? "bg-foreground/10 text-foreground"
							: "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
					)}
					onClick={() => setActiveShelf("mine")}
				>
					<span>My library</span>
					<ChevronDown className="size-3" />
				</button>
				<button
					type="button"
					className={cn(
						"flex h-7 w-full items-center rounded-sm px-2 text-left text-[11px] font-medium transition-colors",
						activeShelf === "lut"
							? "bg-foreground/10 text-primary"
							: "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
					)}
					onClick={() => setActiveShelf("lut")}
				>
					LUT
				</button>
			</aside>

			<section className="min-w-0 flex-1 overflow-y-auto p-3">
				{activeShelf === "mine" ? (
					<div className="space-y-3">
						<button
							type="button"
							className="group relative flex h-[88px] w-[88px] flex-col items-center justify-center rounded-md bg-card text-center text-xs font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
							onClick={() => createAdjustment()}
							aria-label="Add custom adjustment to timeline"
						>
							<span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground opacity-90 transition-opacity group-hover:opacity-100">
								<Plus className="size-3" />
							</span>
							<Layers className="mb-2 size-4 text-primary" />
							Custom adjustment
						</button>
						<div className="flex h-24 items-center justify-center rounded-md border border-dashed border-border/70 px-5 text-center text-xs text-muted-foreground">
							Click a card to create an adjustment track. Its settings appear in
							the properties panel on the right.
						</div>
					</div>
				) : (
					<div className="space-y-3">
						<input
							ref={fileInput}
							type="file"
							accept=".cube,.3dl,text/plain"
							aria-label="Choose LUT file"
							className="hidden"
							onChange={(event) => {
								const file = event.target.files?.[0];
								if (file) void importLut({ file });
								event.target.value = "";
							}}
						/>
						<button
							type="button"
							className="flex h-[134px] w-full flex-col items-center justify-center rounded-md bg-card text-center transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
							aria-label="Import LUT"
							onClick={() => fileInput.current?.click()}
						>
							<span className="mb-2 flex items-center gap-2 text-sm font-medium">
								<CirclePlus className="size-4 text-primary" />
								Import
							</span>
							<span className="text-xs text-muted-foreground">
								Supports .cube/.3dl
							</span>
						</button>
						<div className="flex items-start gap-2 rounded-md border border-border/60 px-3 py-2 text-xs text-muted-foreground">
							<FileUp className="mt-0.5 size-3.5 shrink-0" />
							<span>
								{target
									? `Apply LUT to: ${target.element.name}`
									: "If no adjustment layer is selected, uploading creates an adjustment track automatically."}
							</span>
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="h-8"
							onClick={() => fileInput.current?.click()}
						>
							<Upload className="size-3.5" />
							Choose LUT file
						</Button>
					</div>
				)}
			</section>
		</div>
	);
}
