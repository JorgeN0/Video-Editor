/**
 * Carries "an assistant reached the editor" from the local API to the Connect
 * window, so that the API needs to know nothing about connecting.
 */

type SeenListener = (assistant: { name: string }) => void;

let listener: SeenListener | null = null;

export function setAssistantSeenListener(next: SeenListener): void {
	listener = next;
}

export function noteAssistantSeen({ name }: { name: string }): void {
	listener?.({ name });
}
