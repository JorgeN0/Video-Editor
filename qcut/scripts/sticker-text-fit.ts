const MIN_ONE_LINE_SIZE = 24;

// Weight 900 falls back to Arial Black on Windows, wider than Arial Bold.
export function textWidthEm({ value }: { value: string }): number {
	let width = 0;
	for (const char of value) {
		if (/[MWmw]/.test(char)) width += 0.98;
		else if (/[Iijl'.,:!|]/.test(char)) width += 0.34;
		else if (/[frt ]/.test(char)) width += 0.44;
		else if (/[A-Z]/.test(char)) width += 0.8;
		else width += 0.68;
	}
	return width;
}

export function fitText({
	maxSize,
	maxTwoLineSize = maxSize,
	maxWidth,
	value,
}: {
	maxSize: number;
	maxTwoLineSize?: number;
	maxWidth: number;
	value: string;
}): { fontSize: number; lines: string[] } {
	const sizeFor = (lines: string[], cap: number) =>
		Math.min(
			cap,
			Math.floor(
				maxWidth /
					Math.max(...lines.map((line) => textWidthEm({ value: line })))
			)
		);
	const fontSize = sizeFor([value], maxSize);
	const words = value.split(" ");
	if (fontSize >= MIN_ONE_LINE_SIZE || words.length === 1) {
		return { fontSize, lines: [value] };
	}
	const [lines] = words
		.slice(1)
		.map((_, index) => [
			words.slice(0, index + 1).join(" "),
			words.slice(index + 1).join(" "),
		])
		.sort((a, b) => sizeFor(b, maxSize) - sizeFor(a, maxSize));
	return { fontSize: sizeFor(lines, maxTwoLineSize), lines };
}
