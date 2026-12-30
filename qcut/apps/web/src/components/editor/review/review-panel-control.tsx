import { useEffect, useMemo, useState } from "react";
import type { KeyboardEvent } from "react";
import {
	CheckCircle2,
	ClipboardCopy,
	Clock3,
	MessageSquareMore,
	RotateCcw,
	Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
	decodeReviewPackage,
	encodeReviewPackage,
	type PortableReviewComment,
} from "@/lib/review/review-share";
import { useTranslation } from "@/lib/i18n";
import { formatTimeCode } from "@/lib/time";
import { usePlaybackStore } from "@/stores/editor/playback-store";
import { useProjectStore } from "@/stores/project-store";
import { useReviewStore, type ReviewComment } from "@/stores/review-store";
import { useTimelineStore } from "@/stores/timeline/timeline-store";
import { MAX_REVIEW_COMMENTS } from "@qcut/editor-core/collaboration";

function activateOnKeyboard({
	action,
	event,
}: {
	action: () => void;
	event: KeyboardEvent<HTMLButtonElement>;
}) {
	if (event.key !== "Enter" && event.key !== " ") return;
	event.preventDefault();
	action();
}

function portableComment({
	comment,
}: {
	comment: ReviewComment;
}): PortableReviewComment {
	return {
		author: comment.author,
		createdAt: comment.createdAt,
		id: comment.id,
		resolved: comment.resolved,
		text: comment.text,
		time: comment.time,
		updatedAt: comment.updatedAt,
	};
}

export function ReviewPanelControl() {
	const { t } = useTranslation();
	const activeProject = useProjectStore((state) => state.activeProject);
	const currentTime = usePlaybackStore((state) => state.currentTime);
	const timelineDuration = useTimelineStore((state) =>
		state.getTotalDuration()
	);
	const author = "Editor";
	const comments = useReviewStore((state) => state.comments);
	const loadProject = useReviewStore((state) => state.loadProject);
	const addComment = useReviewStore((state) => state.addComment);
	const mergePackage = useReviewStore((state) => state.mergePackage);
	const removeComment = useReviewStore((state) => state.removeComment);
	const toggleResolved = useReviewStore((state) => state.toggleResolved);
	const [commentText, setCommentText] = useState("");
	const [packageText, setPackageText] = useState("");
	const openComments = useMemo(
		() => comments.filter((comment) => !comment.resolved).length,
		[comments]
	);

	useEffect(() => {
		if (!activeProject?.id) return;
		loadProject({ projectId: activeProject.id });
	}, [activeProject?.id, loadProject]);

	const currentReviewPackage = useMemo(() => {
		if (!activeProject) return null;
		return {
			comments: comments.map((comment) => portableComment({ comment })),
			createdAt: Date.now(),
			project: {
				duration: timelineDuration,
				id: activeProject.id,
				name: activeProject.name,
			},
			version: 1 as const,
		};
	}, [activeProject, comments, timelineDuration]);

	const copyPackage = async () => {
		if (!currentReviewPackage) return;
		const token = encodeReviewPackage({
			reviewPackage: currentReviewPackage,
		});
		try {
			await navigator.clipboard.writeText(token);
			toast.success(t("review.packageCopied"));
		} catch {
			setPackageText(token);
			toast.info(t("review.packageReady"));
		}
	};

	const importPackage = () => {
		const reviewPackage = decodeReviewPackage({ token: packageText });
		if (!reviewPackage) {
			toast.error(t("review.invalidPackage"));
			return;
		}
		const merged = mergePackage({ reviewPackage });
		setPackageText("");
		toast.success(
			merged > 0
				? t("review.commentsMerged", { count: merged })
				: t("review.alreadyCurrent")
		);
	};

	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="relative h-7 gap-1.5 px-2 text-xs"
					aria-label={t("review.triggerAria", { count: openComments })}
					title={t("review.title")}
					data-testid="review-panel-trigger"
				>
					<MessageSquareMore className="h-3.5 w-3.5">
						<title>{t("review.title")}</title>
					</MessageSquareMore>
					<span>{t("review.label")}</span>
					{openComments > 0 ? (
						<span className="grid min-w-4 place-items-center bg-destructive px-1 text-[9px] leading-4 text-destructive-foreground">
							{openComments > 99 ? "99+" : openComments}
						</span>
					) : null}
				</Button>
			</DialogTrigger>
			<DialogContent className="flex max-h-[80vh] max-w-2xl flex-col overflow-hidden">
				<DialogHeader>
					<DialogTitle>{t("review.title")}</DialogTitle>
					<DialogDescription>{t("review.description")}</DialogDescription>
				</DialogHeader>

				<form
					className="border-b border-border pb-3"
					onSubmit={(event) => {
						event.preventDefault();
						const id = addComment({
							author,
							text: commentText,
							time: currentTime,
						});
						if (!id) {
							if (comments.length >= MAX_REVIEW_COMMENTS) {
								toast.error(
									t("review.maxComments", {
										count: MAX_REVIEW_COMMENTS,
									})
								);
							}
							return;
						}
						setCommentText("");
					}}
				>
					<div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
						<span>{author}</span>
						<code>
							{formatTimeCode(
								currentTime,
								"HH:MM:SS:FF",
								activeProject?.fps ?? 30
							)}
						</code>
					</div>
					<Textarea
						value={commentText}
						onChange={(event) => setCommentText(event.target.value)}
						placeholder={t("review.commentPlaceholder")}
						maxLength={2000}
						className="min-h-20 resize-none"
						aria-label={t("review.commentPlaceholder")}
					/>
					<div className="mt-2 flex justify-end">
						<Button
							type="submit"
							size="sm"
							disabled={
								!commentText.trim() || comments.length >= MAX_REVIEW_COMMENTS
							}
						>
							{t("review.addComment")}
						</Button>
					</div>
				</form>

				<div
					className="min-h-0 flex-1 divide-y divide-border overflow-y-auto"
					data-testid="review-comment-list"
				>
					{comments.length === 0 ? (
						<div className="py-10 text-center text-sm text-muted-foreground">
							{t("review.empty")}
						</div>
					) : (
						comments.map((comment) => {
							const seekToComment = () =>
								usePlaybackStore.getState().seek(comment.time);
							const resolveComment = () =>
								toggleResolved({ commentId: comment.id });
							const deleteComment = () =>
								removeComment({ commentId: comment.id });
							return (
								<div
									key={comment.id}
									className={`grid grid-cols-[auto_1fr_auto_auto] items-start gap-2 py-3 ${comment.resolved ? "opacity-55" : ""}`}
									data-testid={`review-comment-${comment.id}`}
								>
									<Button
										type="button"
										variant="text"
										size="sm"
										className="h-7 gap-1 px-1.5 font-mono text-[10px]"
										onClick={seekToComment}
										onKeyDown={(event) =>
											activateOnKeyboard({ action: seekToComment, event })
										}
										title={t("review.jumpToTime")}
									>
										<Clock3 className="h-3 w-3">
											<title>{t("review.jumpToTime")}</title>
										</Clock3>
										{formatTimeCode(
											comment.time,
											"HH:MM:SS:FF",
											activeProject?.fps ?? 30
										)}
									</Button>
									<div className="min-w-0">
										<p className={comment.resolved ? "line-through" : ""}>
											{comment.text}
										</p>
										<p className="mt-1 text-[10px] text-muted-foreground">
											{comment.author}
										</p>
									</div>
									<Button
										type="button"
										variant="text"
										size="icon"
										className="h-7 w-7"
										onClick={resolveComment}
										onKeyDown={(event) =>
											activateOnKeyboard({ action: resolveComment, event })
										}
										aria-label={
											comment.resolved
												? t("review.reopenComment")
												: t("review.resolveComment")
										}
										title={
											comment.resolved
												? t("review.reopenComment")
												: t("review.resolveComment")
										}
									>
										{comment.resolved ? (
											<RotateCcw className="h-3.5 w-3.5">
												<title>{t("review.reopenComment")}</title>
											</RotateCcw>
										) : (
											<CheckCircle2 className="h-3.5 w-3.5">
												<title>{t("review.resolveComment")}</title>
											</CheckCircle2>
										)}
									</Button>
									<Button
										type="button"
										variant="text"
										size="icon"
										className="h-7 w-7 text-destructive"
										onClick={deleteComment}
										onKeyDown={(event) =>
											activateOnKeyboard({ action: deleteComment, event })
										}
										aria-label={t("review.deleteComment")}
										title={t("review.deleteComment")}
									>
										<Trash2 className="h-3.5 w-3.5">
											<title>{t("review.deleteComment")}</title>
										</Trash2>
									</Button>
								</div>
							);
						})
					)}
				</div>

				<div className="border-t border-border pt-3">
					<div className="flex gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="shrink-0 gap-1.5"
							onClick={() => void copyPackage()}
							onKeyDown={(event) =>
								activateOnKeyboard({
									action: () => void copyPackage(),
									event,
								})
							}
							title={t("review.copyPackage")}
						>
							<ClipboardCopy className="h-3.5 w-3.5">
								<title>{t("review.copyPackage")}</title>
							</ClipboardCopy>
							{t("review.copyPackage")}
						</Button>
						<Textarea
							value={packageText}
							onChange={(event) => setPackageText(event.target.value)}
							placeholder={t("review.importPlaceholder")}
							className="min-h-9 flex-1 resize-none py-2 text-[10px]"
							aria-label={t("review.importPackage")}
						/>
						<Button
							type="button"
							variant="secondary"
							size="sm"
							disabled={!packageText.trim()}
							onClick={importPackage}
							onKeyDown={(event) =>
								activateOnKeyboard({
									action: importPackage,
									event,
								})
							}
						>
							{t("review.merge")}
						</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
