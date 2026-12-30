import { describe, it, expect } from "vitest";
import {
	parseSrtContent,
	parseVttContent,
	timeToSeconds,
	secondsToSrtTime,
	srtTimeToFfmpeg,
} from "../srt-parser";

describe("timeToSeconds", () => {
	it("parses HH:MM:SS,mmm format", () => {
		expect(timeToSeconds("00:00:00,000")).toBe(0);
		expect(timeToSeconds("00:01:30,500")).toBe(90.5);
		expect(timeToSeconds("01:00:00,000")).toBe(3600);
		expect(timeToSeconds("02:30:45,123")).toBeCloseTo(9045.123);
	});

	it("parses HH:MM:SS.mmm format (VTT style)", () => {
		expect(timeToSeconds("00:01:30.500")).toBe(90.5);
	});

	it("throws on invalid format", () => {
		expect(() => timeToSeconds("invalid")).toThrow();
	});
});

describe("secondsToSrtTime", () => {
	it("converts seconds to SRT timecode", () => {
		expect(secondsToSrtTime(0)).toBe("00:00:00,000");
		expect(secondsToSrtTime(90.5)).toBe("00:01:30,500");
		expect(secondsToSrtTime(3600)).toBe("01:00:00,000");
	});

	it("round-trips with timeToSeconds", () => {
		const times = ["00:00:00,000", "00:05:30,250", "01:23:45,678"];
		for (const t of times) {
			expect(secondsToSrtTime(timeToSeconds(t))).toBe(t);
		}
	});
});

describe("srtTimeToFfmpeg", () => {
	it("converts comma to dot", () => {
		expect(srtTimeToFfmpeg("00:01:30,500")).toBe("00:01:30.500");
	});
});

describe("parseSrtContent", () => {
	it("parses standard SRT", () => {
		const srt = `1
00:00:01,000 --> 00:00:04,000
Hello world

2
00:00:05,000 --> 00:00:08,000
Second line

3
00:00:09,000 --> 00:00:12,000
Third line
`;
		const entries = parseSrtContent(srt);
		expect(entries).toHaveLength(3);
		expect(entries[0].index).toBe(1);
		expect(entries[0].startTime).toBe("00:00:01,000");
		expect(entries[0].endTime).toBe("00:00:04,000");
		expect(entries[0].text).toBe("Hello world");
		expect(entries[0].startSeconds).toBe(1);
		expect(entries[0].endSeconds).toBe(4);
	});

	it("handles multi-line subtitle text", () => {
		const srt = `1
00:00:01,000 --> 00:00:04,000
Line one
Line two
`;
		const entries = parseSrtContent(srt);
		expect(entries).toHaveLength(1);
		expect(entries[0].text).toBe("Line one Line two");
	});

	it("strips HTML tags", () => {
		const srt = `1
00:00:01,000 --> 00:00:04,000
<b>Bold</b> and <i>italic</i>
`;
		const entries = parseSrtContent(srt);
		expect(entries[0].text).toBe("Bold and italic");
	});

	it("handles BOM", () => {
		const srt = `\uFEFF1
00:00:01,000 --> 00:00:04,000
Hello
`;
		const entries = parseSrtContent(srt);
		expect(entries).toHaveLength(1);
	});

	it("returns empty for empty input", () => {
		expect(parseSrtContent("")).toEqual([]);
		expect(parseSrtContent("  \n  ")).toEqual([]);
	});

	it("skips malformed entries", () => {
		const srt = `1
00:00:01,000 --> 00:00:04,000
Good entry

not a number
00:00:05,000 --> 00:00:08,000
Bad index

3
bad timestamp line
Some text
`;
		const entries = parseSrtContent(srt);
		expect(entries).toHaveLength(1);
		expect(entries[0].text).toBe("Good entry");
	});
});

describe("parseVttContent", () => {
	it("parses standard VTT", () => {
		const vtt = `WEBVTT

00:00:01.000 --> 00:00:04.000
Hello world

00:00:05.000 --> 00:00:08.000
Second line
`;
		const entries = parseVttContent(vtt);
		expect(entries).toHaveLength(2);
		expect(entries[0].startTime).toBe("00:00:01,000");
		expect(entries[0].text).toBe("Hello world");
	});

	it("handles cue identifiers", () => {
		const vtt = `WEBVTT

cue-1
00:00:01.000 --> 00:00:04.000
Hello world
`;
		const entries = parseVttContent(vtt);
		expect(entries).toHaveLength(1);
		expect(entries[0].text).toBe("Hello world");
	});

	it("returns empty for invalid VTT", () => {
		expect(parseVttContent("not a vtt file")).toEqual([]);
	});
});
