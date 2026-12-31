import { usePresetName } from "@/lib/i18n/preset-name";
import { useEffect, useState } from "react";
import type {
	FilterComparisonImage,
	FilterComparisonResult,
} from "@/types/electron";

const STAGE_LABELS: Record<string, string> = {
	"00-input": "Input",
	"01-blur-x": "Horizontal blur",
	"02-blur-y": "Vertical blur",
	"03-fog": "Fog composite",
	"04-lut": "LUT color grading",
};

function ComparisonPicture({
	image,
	label,
}: {
	image: FilterComparisonImage;
	label: string;
}) {
	return (
		<figure className="min-w-0 space-y-1">
			<img
				src={image.png}
				alt={label}
				className="w-full rounded border border-border object-contain"
			/>
			<figcaption className="text-xs text-muted-foreground">{label}</figcaption>
		</figure>
	);
}

export function FilterComparisonResults({
	result,
	inputName,
}: {
	result: FilterComparisonResult;
	inputName: string;
}) {
	const showName = usePresetName();
	const [stage, setStage] = useState("04-lut");
	const selected = result.referenceStages.find(({ name }) => name === stage);
	const [report, setReport] = useState("");
	useEffect(() => {
		const url = URL.createObjectURL(
			new Blob([JSON.stringify({ ...result, inputName }, null, 2)], {
				type: "application/json",
			})
		);
		setReport(url);
		return () => URL.revokeObjectURL(url);
	}, [result, inputName]);
	return (
		<div className="space-y-3" data-testid="filter-comparison-results">
			<p className="text-xs" role="status">
				Comparison complete - {result.width} × {result.height} - strength{" "}
				{result.intensity}%
			</p>
			<div className="grid grid-cols-2 gap-2">
				<ComparisonPicture
					image={result.candidate}
					label="Offcut Metal output"
				/>
				<ComparisonPicture
					image={result.reference}
					label="Standalone C++ reference output"
				/>
				<ComparisonPicture image={result.input} label="Shared input" />
				<ComparisonPicture
					image={result.difference}
					label={`RGB absolute difference ×${result.differenceGain}`}
				/>
			</div>
			<dl className="grid grid-cols-2 gap-1 text-xs" aria-label="Pixel error">
				<dt>RGB mean absolute error</dt>
				<dd>{result.metrics.rgbMae.toFixed(4)}</dd>
				<dt>RGB root mean square error</dt>
				<dd>{result.metrics.rgbRmse.toFixed(4)}</dd>
				<dt>RGB maximum error</dt>
				<dd>{result.metrics.rgbMax}</dd>
				<dt>Alpha maximum error</dt>
				<dd>{result.metrics.alphaMax}</dd>
				<dt>Different pixels</dt>
				<dd>
					{result.metrics.changedPixels} / {result.metrics.pixelCount}
				</dd>
			</dl>
			<p className="text-xs text-muted-foreground">
				Errors are in 0–255 levels. This compares two Offcut implementations and
				does not mean the output matches JianYing.
			</p>
			<label className="block space-y-1 text-xs">
				<span>C++ compute stages</span>
				<select
					aria-label="C++ compute stages"
					value={stage}
					onChange={(event) => setStage(event.target.value)}
					className="w-full rounded border border-border bg-background p-1"
				>
					{result.referenceStages.map(({ name }) => (
						<option key={name} value={name}>
							{STAGE_LABELS[name] ?? showName(name)}
						</option>
					))}
				</select>
			</label>
			{selected && (
				<ComparisonPicture
					image={selected}
					label={`C++: ${STAGE_LABELS[selected.name] ?? showName(selected.name)}`}
				/>
			)}
			<p className="text-xs text-muted-foreground">
				Stage images come from C++ only. Intermediate Metal stages are not
				currently captured.
			</p>
			<a
				className="inline-block rounded border border-border px-3 py-1.5 text-xs underline"
				download="qcut-fog-comparison.json"
				href={report}
			>
				Download comparison report (with images)
			</a>
		</div>
	);
}
