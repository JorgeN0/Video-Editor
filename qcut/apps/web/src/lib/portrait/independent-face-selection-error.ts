export class IndependentFaceSelectionError extends Error {
	constructor({ count, cause }: { count: number; cause: unknown }) {
		const message =
			count === 0
				? "Offcut face retouch found no clear face. Choose a clip with a clearly visible face, or turn off face effects."
				: `Offcut face retouch found ${count} faces in the current frame and cannot tell which one to process. Choose a single-person clip, or turn off face effects and keep body shaping.`;
		super(message, { cause });
		this.name = "IndependentFaceSelectionError";
	}
}
