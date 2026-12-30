import type {
	AIFillerWordItem,
	AnalyzeFillersResult,
} from "../supporting-types";

/** Filler-word analysis. */
export interface TranscriptionAPI {
	analyzeFillers: (options: {
		words: AIFillerWordItem[];
		languageCode: string;
	}) => Promise<AnalyzeFillersResult>;
}
