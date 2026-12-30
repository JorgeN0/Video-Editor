/**
 * SRT generation tests.
 */

import { describe, expect, it } from "vitest";
import {
	generateSrt,
	extractWordTimestamps,
	type WordTimestamp,
} from "../native-pipeline/output/srt-generator.js";

describe("SRT Generator", () => {
	const sampleWords: WordTimestamp[] = [
		{ word: "Hello", start: 0.0, end: 0.5 },
		{ word: "world", start: 0.6, end: 1.0 },
		{ word: "this", start: 1.1, end: 1.3 },
		{ word: "is", start: 1.4, end: 1.5 },
		{ word: "a", start: 1.6, end: 1.7 },
		{ word: "test", start: 1.8, end: 2.0 },
		{ word: "of", start: 2.1, end: 2.3 },
		{ word: "the", start: 2.4, end: 2.5 },
		{ word: "subtitle", start: 2.6, end: 3.0 },
		{ word: "generation", start: 3.1, end: 3.5 },
	];

	it("generates valid SRT format", () => {
		const srt = generateSrt(sampleWords, { maxWords: 5, maxDuration: 4.0 });
		expect(srt).toContain("1\n");
		expect(srt).toContain("-->");
		expect(srt).toContain("Hello world this is a");
	});

	it("respects maxWords limit", () => {
		const srt = generateSrt(sampleWords, { maxWords: 3, maxDuration: 10.0 });
		const entries = srt.split("\n\n").filter((e) => e.trim());
		// With 10 words and max 3 per line, should get 4 entries (3+3+3+1)
		expect(entries.length).toBe(4);
	});

	it("respects maxDuration limit", () => {
		const longWords: WordTimestamp[] = [
			{ word: "A", start: 0.0, end: 0.5 },
			{ word: "B", start: 1.0, end: 1.5 },
			{ word: "C", start: 2.0, end: 2.5 },
			{ word: "D", start: 5.0, end: 5.5 },
			{ word: "E", start: 6.0, end: 6.5 },
		];
		const srt = generateSrt(longWords, { maxWords: 100, maxDuration: 2.0 });
		const entries = srt.split("\n\n").filter((e) => e.trim());
		// Words A,B,C span 0-2.5s (>2.0), should split at C
		// D,E span 5.0-6.5s (<2.0), should stay together
		expect(entries.length).toBeGreaterThanOrEqual(2);
	});

	it("uses default maxWords=8 and maxDuration=4.0", () => {
		const srt = generateSrt(sampleWords);
		expect(srt).toContain("Hello world this is a test of the");
		// 8 words in first entry, 2 in second
		const entries = srt.split("\n\n").filter((e) => e.trim());
		expect(entries.length).toBe(2);
	});

	it("formats timecodes correctly", () => {
		const srt = generateSrt([{ word: "test", start: 3661.123, end: 3662.456 }]);
		// 3661.123s = 01:01:01,123
		expect(srt).toContain("01:01:01,123");
	});

	describe("extractWordTimestamps", () => {
		it("extracts from { words: [...] } format", () => {
			const data = {
				words: [
					{ word: "hello", start: 0, end: 0.5 },
					{ word: "world", start: 0.6, end: 1.0 },
				],
			};
			const result = extractWordTimestamps(data);
			expect(result).toHaveLength(2);
			expect(result![0].word).toBe("hello");
		});

		it("extracts from { segments: [{ words: [...] }] } format", () => {
			const data = {
				segments: [
					{
						words: [
							{ word: "hello", start: 0, end: 0.5 },
							{ word: "world", start: 0.6, end: 1.0 },
						],
					},
					{
						words: [{ word: "test", start: 1.5, end: 2.0 }],
					},
				],
			};
			const result = extractWordTimestamps(data);
			expect(result).toHaveLength(3);
		});

		it("returns undefined for invalid data", () => {
			expect(extractWordTimestamps(null)).toBeUndefined();
			expect(extractWordTimestamps("text")).toBeUndefined();
			expect(extractWordTimestamps({})).toBeUndefined();
		});
	});
});

