"use client";

import { MOTION_STICKERS } from "@/lib/stickers/sticker-motion-packs";
import { findStickerCatalogItem } from "@/lib/stickers/sticker-catalog";
import { useTranslation } from "@/lib/i18n";
import {
	Check,
	CloudDownload,
	Loader2,
	RefreshCw,
	Store,
	Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
	STICKER_STORE_PACKS,
	type StickerStorePack,
} from "@/lib/stickers/sticker-pack-catalog";
import {
	useStickerPackStore,
	type StickerPackOperation,
} from "@/stores/sticker-pack-store";
import { useStickerPackManager } from "../hooks/use-sticker-pack-manager";
import { StickerGrid } from "./sticker-grid";
import { StickerItem } from "./sticker-item";

interface StickerStorefrontProps {
	onDownload: (iconId: string, name: string) => void | Promise<void>;
	onSelect: (iconId: string, name: string) => void;
}

function packPreviewItems({ pack }: { pack: StickerStorePack }) {
	return pack.items.slice(0, pack.animated ? 12 : 6);
}

function formatByteSize({ bytes }: { bytes: number }): string {
	if (bytes <= 0) return "";
	if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StickerPackActionIcon({
	builtIn,
	busy,
	installed,
	operationStatus,
	updateAvailable,
}: {
	builtIn: boolean;
	busy: boolean;
	installed: boolean;
	operationStatus?: StickerPackOperation["status"];
	updateAvailable: boolean;
}) {
	if (busy) {
		return <Loader2 className="size-3 animate-spin" aria-hidden="true" />;
	}
	if (builtIn) return <Check className="size-3" aria-hidden="true" />;
	if (updateAvailable || operationStatus === "failed") {
		return <RefreshCw className="size-3" aria-hidden="true" />;
	}
	if (installed) return <Trash2 className="size-3" aria-hidden="true" />;
	return <CloudDownload className="size-3" aria-hidden="true" />;
}

export function StickerStorefront({
	onDownload,
	onSelect,
}: StickerStorefrontProps) {
	const installedPacks = useStickerPackStore((state) => state.installedPacks);
	const operationsByPackId = useStickerPackStore(
		(state) => state.operationsByPackId
	);
	const { installPack, removePack } = useStickerPackManager();
	const { locale } = useTranslation();
	return (
		<div className="h-full overflow-y-auto" data-testid="sticker-storefront">
			<header className="flex items-center justify-between px-3 py-3">
				<div className="flex min-w-0 items-center gap-2">
					<Store className="size-4 shrink-0 text-primary">
						<title>Sticker store</title>
					</Store>
					<div className="min-w-0">
						<h3 className="truncate text-xs font-semibold">Sticker store</h3>
						<p className="text-[10px] text-muted-foreground">
							Asset packs: {STICKER_STORE_PACKS.length}
						</p>
					</div>
				</div>
			</header>

			<TooltipProvider>
				{STICKER_STORE_PACKS.map((pack) => {
					const installedRecord = installedPacks[pack.id];
					const installed = installedRecord !== undefined;
					const updateAvailable =
						installed && installedRecord.version < pack.version;
					const operation = operationsByPackId[pack.id];
					const busy =
						operation?.status === "installing" ||
						operation?.status === "removing";
					const progressPercent = Math.round((operation?.progress ?? 0) * 100);
					const locked = !installed;
					let actionLabel = "Download";
					if (pack.builtIn) actionLabel = "Built-in";
					if (installed && !updateAvailable && !pack.builtIn) {
						actionLabel = "Remove";
					}
					if (updateAvailable) actionLabel = "Update";
					if (operation?.status === "installing") {
						actionLabel = `Downloading ${progressPercent}%`;
					}
					if (operation?.status === "removing") {
						actionLabel = `Removing ${progressPercent}%`;
					}
					if (operation?.status === "failed") actionLabel = "Retry";
					const packName = locale === "zh" ? pack.localizedName : pack.name;
					const handleLockedSelect = () => {
						toast.info(`Add ${packName} first`);
					};
					return (
						<section
							key={pack.id}
							className="border-t border-border/50 px-3 py-3"
							data-testid={`sticker-pack-${pack.id}`}
						>
							<div className="mb-2.5 flex items-start justify-between gap-2">
								<div className="flex min-w-0 gap-2">
									<span className="text-base" aria-hidden="true">
										{pack.emoji}
									</span>
									<div className="min-w-0">
										<div className="flex items-center gap-1">
											<h4 className="truncate text-[11px] font-medium">
												{packName}
											</h4>
										</div>
										<p className="mt-0.5 line-clamp-2 text-[9px] leading-3 text-muted-foreground">
											{pack.description}
										</p>
										<p className="mt-1 text-[9px] tabular-nums text-muted-foreground">
											Items: {pack.items.length} · v{pack.version}
											{installedRecord?.cachedBytes
												? ` · ${formatByteSize({ bytes: installedRecord.cachedBytes })}`
												: ""}
										</p>
									</div>
								</div>
								<Button
									type="button"
									variant={installed ? "outline" : "secondary"}
									size="sm"
									className="h-7 shrink-0 gap-1 px-2 text-[10px]"
									disabled={pack.builtIn || busy}
									onClick={() => {
										if (installed && !updateAvailable) {
											void removePack({ pack }).then((removed) => {
												if (removed) toast.success(`Removed ${packName}`);
												if (!removed)
													toast.error(`Failed to remove ${packName}`);
											});
											return;
										}
										void installPack({ pack }).then((installedSuccessfully) => {
											if (installedSuccessfully) {
												toast.success(
													updateAvailable
														? `Updated ${packName}`
														: `Downloaded ${packName}`
												);
												return;
											}
											toast.error(`Failed to download ${packName}`);
										});
									}}
									onKeyDown={(event) => {
										if (event.key === " ") {
											event.preventDefault();
											event.currentTarget.click();
										}
									}}
								>
									<StickerPackActionIcon
										builtIn={pack.builtIn}
										busy={busy}
										installed={installed}
										operationStatus={operation?.status}
										updateAvailable={updateAvailable}
									/>
									{actionLabel}
								</Button>
							</div>
							{busy && operation && (
								<div className="mb-2.5 space-y-1">
									<Progress value={progressPercent} className="h-1" />
									<p className="text-right text-[9px] tabular-nums text-muted-foreground">
										{operation.completedItems}/{operation.totalItems}
									</p>
								</div>
							)}
							{operation?.status === "failed" && operation.error && (
								<p className="mb-2.5 line-clamp-2 text-[9px] text-destructive">
									{operation.error}
								</p>
							)}

							<StickerGrid testId={`sticker-pack-grid-${pack.id}`}>
								{packPreviewItems({ pack }).map((sticker) => (
									<StickerItem
										key={sticker.id}
										animated={sticker.animated}
										collection={sticker.collection}
										icon={sticker.icon}
										isLocked={locked}
										layout="catalog"
										name={
											(locale === "zh"
												? sticker.name
												: (findStickerCatalogItem(sticker)?.name ??
													MOTION_STICKERS.find(({ id }) => id === sticker.id)
														?.name)) ?? sticker.name
										}
										onDownload={onDownload}
										onLockedSelect={handleLockedSelect}
										onSelect={onSelect}
									/>
								))}
							</StickerGrid>
						</section>
					);
				})}
			</TooltipProvider>
		</div>
	);
}
