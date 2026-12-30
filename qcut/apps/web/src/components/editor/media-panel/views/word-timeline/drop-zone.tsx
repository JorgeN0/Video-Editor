"use client";

import { useCallback, useRef } from "react";
import { useDragDrop } from "@/hooks/use-drag-drop";
import { Upload, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { isJsonFile } from "./helpers";

export interface DropZoneProps {
	onJsonSelect: (file: File) => void;
	isLoading: boolean;
}

/** Drag-and-drop zone for opening a JSON transcript file. */
export function DropZone({ onJsonSelect, isLoading }: DropZoneProps) {
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleFiles = useCallback(
		(files: FileList) => {
			const file = files[0];
			if (!file) return;
			if (!isJsonFile(file.name)) {
				toast.error("Unsupported file type. Select a JSON transcript file.");
				return;
			}
			onJsonSelect(file);
		},
		[onJsonSelect]
	);

	const { isDragOver, dragProps } = useDragDrop({ onDrop: handleFiles });

	return (
		<div className="flex-1 flex items-center justify-center p-4" {...dragProps}>
			<input
				ref={fileInputRef}
				type="file"
				accept=".json"
				onChange={({ target }) => {
					if (target.files) handleFiles(target.files);
					target.value = "";
				}}
				className="hidden"
			/>
			<button
				type="button"
				onClick={() => fileInputRef.current?.click()}
				disabled={isLoading}
				className={cn(
					"border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all w-full max-w-sm",
					"hover:border-primary hover:bg-primary/5",
					isDragOver
						? "border-primary bg-primary/10 scale-105"
						: "border-muted-foreground/25",
					isLoading && "pointer-events-none opacity-50"
				)}
			>
				{isLoading ? (
					<>
						<Loader2 className="w-12 h-12 mx-auto mb-4 text-primary animate-spin">
							<title>Loading</title>
						</Loader2>
						<p className="text-sm text-muted-foreground">Loading...</p>
					</>
				) : (
					<>
						<Upload className="w-10 h-10 mx-auto mb-4 text-muted-foreground">
							<title>Upload</title>
						</Upload>
						<p className="text-sm text-muted-foreground">
							Drop a transcript JSON file here, or click to select
						</p>
					</>
				)}
			</button>
		</div>
	);
}
